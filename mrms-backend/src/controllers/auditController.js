// ═══════════════════════════════════════════════
// GA-11: Audit Logs Controller — Read-only
// ═══════════════════════════════════════════════
const { query } = require('../config/db');
const { success, paginated, safeInt } = require('../utils/helpers');

const list = async (req, res, next) => {
  try {
    const page = safeInt(req.query.page, 1);
    const limit = Math.min(safeInt(req.query.limit, 50), 200);
    const offset = (page - 1) * limit;
    const { action, tableName, userId, from, to, recordId } = req.query;

    let where = []; let params = []; let idx = 1;
    if (action) { where.push(`action = $${idx++}`); params.push(action); }
    if (tableName) { where.push(`table_name = $${idx++}`); params.push(tableName); }
    if (userId) { where.push(`user_id = $${idx++}`); params.push(userId); }
    if (recordId) { where.push(`record_id = $${idx++}`); params.push(recordId); }
    if (from) { where.push(`created_at >= $${idx++}`); params.push(from); }
    if (to) { where.push(`created_at <= $${idx++}`); params.push(to); }

    const wc = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const count = await query(`SELECT COUNT(*) FROM audit_logs ${wc}`, params);
    const result = await query(`
      SELECT al.id, al.username, al.user_name_ar, al.action, al.table_name, al.record_id,
             al.details, al.ip_address, al.created_at
      FROM audit_logs al ${wc}
      ORDER BY al.created_at DESC
      LIMIT $${idx++} OFFSET $${idx++}
    `, [...params, limit, offset]);

    return paginated(res, { rows: result.rows, total: parseInt(count.rows[0].count), page, limit });
  } catch (err) { next(err); }
};

const getByRecord = async (req, res, next) => {
  try {
    const { tableName, recordId } = req.params;
    const result = await query(
      'SELECT * FROM audit_logs WHERE table_name = $1 AND record_id = $2 ORDER BY created_at',
      [tableName, recordId]
    );
    return success(res, result.rows);
  } catch (err) { next(err); }
};

const getStats = async (req, res, next) => {
  try {
    const result = await query(`
      SELECT action, COUNT(*) AS count
      FROM audit_logs
      WHERE created_at >= NOW() - INTERVAL '30 days'
      GROUP BY action ORDER BY count DESC
    `);
    return success(res, result.rows, 'إحصائيات التدقيق — آخر 30 يوم');
  } catch (err) { next(err); }
};

module.exports = { list, getByRecord, getStats };
