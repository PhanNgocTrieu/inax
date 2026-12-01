import type { Access, FieldAccess } from 'payload'

export type Role = 'admin' | 'sales' | 'warehouse' | 'editor'
export const ROLE_OPTIONS: { label: string; value: Role }[] = [
    { label: 'Quản trị', value: 'admin' },
    { label: 'Bán hàng', value: 'sales' },
    { label: 'Kho', value: 'warehouse' },
    { label: 'Biên tập nội dung', value: 'editor' },
]

const roleOf = (u: unknown): Role | undefined =>
    u && typeof u === 'object' && 'role' in u ? (u as { role?: Role }).role : undefined

export const anyone: Access = () => true
/** Any logged-in staff member */
export const staff: Access = ({ req }) => Boolean(req.user)
export const adminOnly: Access = ({ req }) => roleOf(req.user) === 'admin'
/** Admin is always allowed; plus the given roles */
export const hasRole =
    (...roles: Role[]): Access =>
    ({ req }) => {
        const r = roleOf(req.user)
        return r === 'admin' || (r !== undefined && roles.includes(r))
    }
export const fieldHasRole =
    (...roles: Role[]): FieldAccess =>
    ({ req }) => {
        const r = roleOf(req.user)
        return r === 'admin' || (r !== undefined && roles.includes(r))
    }
