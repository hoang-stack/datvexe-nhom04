const { Router } = require('express');
const { z } = require('zod');
const phanTrang = require('../../lib/phan-trang');
const { kiemTraJson, gomLoi } = require('../../middlewares/kiem-tra');
const { canVaiTro } = require('../tai-khoan/phan-quyen');
const { danhSachDatCho } = require('./q07');
const dbp = require('./dbp-dat-cho');

const router = Router();
const GOC = '/api/v1/dat-cho';
const quanTri = canVaiTro('quan_tri');
const id = z.number().int().positive().max(2147483647);
const idQuery = z.string().regex(/^[1-9][0-9]*$/).transform(Number).pipe(id);
const schemaMa = z.object({ maDatCho: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{8}$/) });
const ngay = z.string().regex(/^(?!0000)\d{4}-\d{2}-\d{2}$/).refine(v => {
  const d = new Date(v + 'T00:00:00Z');
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === v;
}, 'Ngày không hợp lệ.');
const schemaLoc = z.object({
  ma: z.string().trim().max(8).optional(),
  q: z.string().trim().max(8).optional(),
  sapXep: z.enum(['moi-nhat', 'cu-nhat']).default('moi-nhat'),
  chuyenId: idQuery.optional(),
  ngay: ngay.optional(),
  trangThai: z.enum(['pending','paid','cancelled','expired','checked_in']).optional(),
  trang: idQuery.default(1),
  moiTrang: idQuery.pipe(z.number().max(100)).default(20),
});
// Strict body: không nhận giá, trạng thái, chủ đơn hoặc mã do client tự đặt.
const schemaLienHe = z.strictObject({
  hoTen: z.string().trim().min(2).max(100),
  soDienThoai: z.string().trim().regex(/^0[0-9]{9}$/),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  diemDonId: id,
  diemTraId: id,
});
const schemaTao = schemaLienHe.extend({
  chuyenId: id,
  ghe: z.array(z.string().trim().toUpperCase().regex(/^[A-Z0-9]{1,10}$/)).min(1).max(5)
    .refine(v => new Set(v).size === v.length, 'Không được chọn trùng ghế.'),
});
const schemaHuy = z.strictObject({ lyDo: z.string().trim().min(1).max(500) });

function kiemTraMaVaBody(schema) {
  return (req, res, next) => {
    const ma = schemaMa.safeParse(req.params);
    const body = schema.safeParse(req.body ?? {});
    if (ma.success && body.success) {
      req.duLieu = { ...body.data, ...ma.data };
      return next();
    }
    const truong = gomLoi([...(ma.error?.issues ?? []), ...(body.error?.issues ?? [])]);
    return res.status(400).json({ loi: {
      ma: 'DU_LIEU_KHONG_HOP_LE', thongBao: Object.values(truong)[0], truong,
    } });
  };
}

router.get(GOC, quanTri, kiemTraJson(schemaLoc, 'query'), async (req,res) => {
  const { trang, moiTrang, q, ma, ...loc } = req.duLieu;
  loc.ma = q ?? ma;
  const { tong } = await danhSachDatCho(loc, { limit: 0 });
  const pt = phanTrang({ tong, trang, moiTrang });
  const { ds } = await danhSachDatCho(loc, { limit: pt.limit, offset: pt.offset });
  res.json({ duLieu: ds, phanTrang: { trang: pt.trang, moiTrang, tong: pt.tong, tongTrang: pt.tongTrang } });
});
router.get(GOC + '/:maDatCho', quanTri, kiemTraJson(schemaMa, 'params'), async (req,res) => {
  res.json({ duLieu: await dbp.chiTiet(req.duLieu.maDatCho) });
});
router.post(GOC, quanTri, kiemTraJson(schemaTao), async (req,res) => {
  const duLieu = await dbp.tao(req.duLieu);
  res.status(201).location(GOC + '/' + duLieu.maDatCho).json({ duLieu });
});
router.put(GOC + '/:maDatCho', quanTri, kiemTraMaVaBody(schemaLienHe), async (req,res) => {
  const { maDatCho, ...body } = req.duLieu;
  res.json({ duLieu: await dbp.sua(maDatCho, body) });
});
// Hủy nghiệp vụ thay vì DELETE vật lý: giữ giao dịch, vé, lịch sử và tiền hoàn.
router.post(GOC + '/:maDatCho/huy', quanTri, kiemTraMaVaBody(schemaHuy), async (req,res) => {
  res.json({ duLieu: await dbp.huy(req.duLieu.maDatCho, req.session.nguoiDung, req.duLieu.lyDo) });
});
module.exports = router;
