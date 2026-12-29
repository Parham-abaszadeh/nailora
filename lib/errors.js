// خطایی که متنش امن است و می‌تواند به کاربر نشان داده شود
export class UserError extends Error {
  constructor(message, extra) {
    super(message);
    this.extra = extra;
  }
}
export const need = (ok, msg = 'دسترسی ندارید', extra) => { if (!ok) throw new UserError(msg, extra); };
