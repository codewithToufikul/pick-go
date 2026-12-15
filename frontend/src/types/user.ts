export type UserRole = "customer" | "shop_owner" | "admin";

export interface User {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  roles?: UserRole[];
  role?: UserRole;
  phone: string | null;
  address: string;
  photo: string | null;
  photo_url: string;
  date_joined: string;
}

export function userHasRole(user: User | null | undefined, role: UserRole): boolean {
  if (!user) return false;
  if (Array.isArray(user.roles)) return user.roles.includes(role);
  return user.role === role;
}

export function getUserRoleLabel(user: User | null | undefined): string {
  if (!user) return "customer";
  const primary = Array.isArray(user.roles) && user.roles.length > 0
    ? user.roles[0]
    : user.role ?? "customer";
  return primary.replace("_", " ");
}

export interface AuthTokens {
  access: string;
  refresh: string;
}

export interface AuthResponse extends AuthTokens {
  user: User;
}
