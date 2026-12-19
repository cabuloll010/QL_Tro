import type { AuthUser } from '../types/auth.js';
import { HttpError } from './httpError.js';

export function assertCanAccessOwner(user: AuthUser, ownerId: number): void {
  if (user.role === 'LANDLORD' && ownerId !== user.id) {
    throw new HttpError(403, 'You do not have permission to access this resource');
  }
}
