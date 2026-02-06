import { Request, Response, NextFunction } from 'express'
import jwt from 'jsonwebtoken'

export interface AuthRequest extends Request {
  userId?: string
  isSeller?: boolean
  isAdmin?: boolean
  user?: {
    id: string
    email: string
    isSeller: boolean
    isAdmin: boolean
  }
}


export const authenticate = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '')

    if (!token) {
      return res.status(401).json({ error: 'No token provided' })
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as {
      userId: string
      email: string
      isSeller: boolean
      isAdmin: boolean
    }

    req.userId = decoded.userId
    req.isSeller = decoded.isSeller
    req.isAdmin = decoded.isAdmin

    next()
  } catch (error) {
    return res.status(401).json({ error: 'Invalid token' })
  }
}

export const requireSeller = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  if (!req.isSeller && !req.isAdmin) {
    return res.status(403).json({ error: 'Seller access required' })
  }
  next()
}

export const requireAdmin = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  if (!req.isAdmin) {
    return res.status(403).json({ error: 'Admin access required' })
  }
  next()
}
