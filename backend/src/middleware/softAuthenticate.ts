import { Request, Response, NextFunction } from 'express'
import jwt from 'jsonwebtoken'

/**
 * Soft Authentication Middleware
 * Attempts to identify the user from the JWT token in the Authorization header.
 * Unlike standard authenticate, this does NOT throw an error if the token is missing or invalid.
 * It simply continues to the next middleware, whether req.userId is set or not.
 * This is crucial for rate limiting globally across both public and private routes.
 */
export const softAuthenticate = (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const token = req.headers.authorization?.replace('Bearer ', '')

        if (token) {
            const decoded = jwt.verify(token, process.env.JWT_SECRET!) as {
                userId: string
                email: string
                isSeller: boolean
                isAdmin: boolean
            }

            req.userId = decoded.userId
            req.isSeller = decoded.isSeller
            req.isAdmin = decoded.isAdmin
        }
    } catch (error) {
        // Silently fail - req.userId will remain undefined
        // console.log('Soft auth failed:', error.message)
    }

    next()
}
