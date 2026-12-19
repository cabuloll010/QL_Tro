export type Role = 'ADMIN' | 'LANDLORD' | 'TENANT';

export interface AuthUser {
  id: number;
  username: string;
  role: Role;
}

export interface PublicUser {
  id: number;
  username: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  cccd: string | null;
  role: Role;
  is_active: boolean;
  created_at: Date;
}
