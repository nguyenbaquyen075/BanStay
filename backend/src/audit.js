// Ghi nhật ký hoạt động hệ thống; detail là chuỗi ngắn mô tả, không chứa mật khẩu hay token.
export function audit(req, action, targetType = null, targetId = null, detail = null, actorId = req.user?.id ?? null) {
  req.db.prepare('INSERT INTO audit_log(actor_id,action,target_type,target_id,detail,ip) VALUES(?,?,?,?,?,?)')
    .run(actorId, action, targetType, targetId, detail == null ? null : String(detail).slice(0, 500), req.ip || '');
}
