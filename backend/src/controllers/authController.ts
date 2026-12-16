import { UserRole } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { Request, Response } from 'express';
import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import { AppError, asyncHandler } from '../utils/errors';

export const login = asyncHandler(async (req: Request, res: Response) => {
  const { email, password, role } = req.body as {
    email: string;
    password: string;
    role?: UserRole;
  };

  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase().trim() },
    include: { doctorProfile: { select: { id: true, department: true, speciality: true } } },
  });

  if (!user || !user.active) {
    throw new AppError('Invalid email or password', 401);
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw new AppError('Invalid email or password', 401);
  }

  if (role && user.role !== role) {
    throw new AppError(
      `Role mismatch: this account belongs to ${user.role}, not ${role}`,
      403
    );
  }

  const signOptions: SignOptions = {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
  };

  const token = jwt.sign({ id: user.id, role: user.role }, env.JWT_SECRET, signOptions);

  res.json({
    success: true,
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      doctorProfile: user.doctorProfile,
    },
  });
});

export const register = asyncHandler(async (req: Request, res: Response) => {
  const { name, email, password, role, department, speciality } = req.body as {
    name: string;
    email: string;
    password: string;
    role: 'RECEPTION' | 'DOCTOR' | 'BILLING';
    department?: string;
    speciality?: string;
  };

  const normalizedEmail = email.toLowerCase().trim();
  const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (existing) {
    throw new AppError('An account with this email already exists', 409);
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const createdUser = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        name: name.trim(),
        email: normalizedEmail,
        passwordHash,
        role: role as UserRole,
        active: true,
      },
    });

    if (role === 'DOCTOR') {
      await tx.doctor.create({
        data: {
          userId: user.id,
          name: name.trim().startsWith('Dr.') ? name.trim() : `Dr. ${name.trim()}`,
          department: department?.trim() || 'General Medicine',
          speciality: speciality?.trim() || 'General Physician',
          consultationFee: 600,
          availability: {
            days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
            startTime: '09:00',
            endTime: '17:00',
            slotMinutes: 30,
          },
        },
      });
    }

    return tx.user.findUniqueOrThrow({
      where: { id: user.id },
      include: { doctorProfile: { select: { id: true, department: true, speciality: true } } },
    });
  });

  const signOptions: SignOptions = {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
  };
  const token = jwt.sign(
    { id: createdUser.id, role: createdUser.role },
    env.JWT_SECRET,
    signOptions
  );

  res.status(201).json({
    success: true,
    token,
    user: {
      id: createdUser.id,
      name: createdUser.name,
      email: createdUser.email,
      role: createdUser.role,
      doctorProfile: createdUser.doctorProfile,
    },
  });
});

export const getMe = asyncHandler(async (req: Request, res: Response) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      active: true,
      createdAt: true,
      doctorProfile: { select: { id: true, department: true, speciality: true } },
    },
  });

  res.json({ success: true, user });
});

export const listUsers = asyncHandler(async (_req: Request, res: Response) => {
  const users = await prisma.user.findMany({
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      active: true,
      createdAt: true,
      doctorProfile: { select: { id: true, department: true } },
    },
  });
  res.json({ success: true, users });
});

export const createUser = asyncHandler(async (req: Request, res: Response) => {
  const { name, email, password, role, active } = req.body;
  const normalizedEmail = email.toLowerCase().trim();

  const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (existing) {
    throw new AppError('A user with this email already exists', 409);
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: {
      name,
      email: normalizedEmail,
      passwordHash,
      role,
      active: active ?? true,
    },
    select: { id: true, name: true, email: true, role: true, active: true, createdAt: true },
  });

  res.status(201).json({ success: true, user });
});

export const toggleUserActive = asyncHandler(async (req: Request, res: Response) => {
  const id = String(req.params.id);
  if (id === req.user!.id) {
    throw new AppError('You cannot deactivate your own account', 400);
  }

  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError('User not found', 404);
  }

  const user = await prisma.user.update({
    where: { id },
    data: { active: !existing.active },
    select: { id: true, name: true, email: true, role: true, active: true },
  });

  res.json({ success: true, user });
});

export const listAuditLogs = asyncHandler(async (_req: Request, res: Response) => {
  const logs = await prisma.auditLog.findMany({
    take: 50,
    orderBy: { createdAt: 'desc' },
    include: {
      user: { select: { id: true, name: true, email: true, role: true } },
    },
  });
  res.json({ success: true, logs });
});
