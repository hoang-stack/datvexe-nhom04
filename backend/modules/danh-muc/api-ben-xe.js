// Module danh-muc (Phúc): 5 API REST cho bến xe, phần của Phúc trong đồ án môn Cơ sở dữ liệu (nhánh ltcsdl).
//
//   GET    /api/v1/ben-xe        danh sách (quản trị): q (tìm không dấu theo tên), tinhThanh, sapXep=tinh|ten,
//                                trang (vượt quá thì về trang cuối, như helper phanTrang), moiTrang
//   GET    /api/v1/ben-xe/:id    chi tiết (quản trị): số tuyến đi, số tuyến đến, các điểm đón/trả tại bến
//   POST   /api/v1/ben-xe        thêm (quản trị): tạo kèm điểm đón/trả tại bến, một giao dịch
//   PUT    /api/v1/ben-xe/:id    sửa (quản trị): trigger ben_xe_dong_bo_tinh_diem đồng bộ tỉnh của điểm
//   DELETE /api/v1/ben-xe/:id    xóa (quản trị): bến còn tuyến hoặc còn nhân viên thì 409
//
// Thành công: { duLieu, phanTrang? }. Lỗi: { loi: { ma, thongBao, truong? } } (xu-ly-loi.js, kiem-tra.js).
// Cả 5 API cần phiên quản trị (chưa đăng nhập 401, vai trò khác 403); POST, PUT, DELETE cần thêm
// header x-csrf-token (chongCsrf trong backend/app.js).
// Câu SQL dùng lại hàm của trang Q02 trong truy-van.js, nên web và API cùng một quy tắc.

const { Router } = require('express');
const { z } = require('zod');
const AppError = require('../../lib/AppError');
const phanTrang = require('../../lib/phan-trang');
const { kiemTraJson, gomLoi } = require('../../middlewares/kiem-tra');
const { canVaiTro } = require('../tai-khoan/phan-quyen');
const truyVan = require('./truy-van');

const router = Router();
const GOC = '/api/v1/ben-xe';

const schemaLoc = z.object({
  q: z.string().trim().max(100, 'Từ khóa tối đa 100 ký tự').optional(),
  tinhThanh: z.string().trim().max(60, 'Tỉnh/thành tối đa 60 ký tự').optional(),
  sapXep: z.enum(['tinh', 'ten'], { error: 'sapXep chỉ nhận tinh hoặc ten' }).default('tinh'),
  trang: z.coerce
    .number({ error: 'trang phải là số nguyên từ 1' })
    .int('trang phải là số nguyên từ 1')
    .min(1, 'trang phải là số nguyên từ 1')
    .default(1),
  moiTrang: z.coerce
    .number({ error: 'moiTrang phải là số nguyên từ 1 đến 100' })
    .int('moiTrang phải là số nguyên từ 1 đến 100')
    .min(1, 'moiTrang phải là số nguyên từ 1 đến 100')
    .max(100, 'moiTrang phải là số nguyên từ 1 đến 100')
    .default(20),
});

// Cột id là integer của PostgreSQL: lớn hơn 2147483647 thì CSDL báo lỗi tràn số, nên chặn từ đây (400)
const ID_TOI_DA = 2147483647;
const schemaId = z.object({
  id: z.coerce
    .number({ error: 'id phải là số nguyên dương' })
    .int('id phải là số nguyên dương')
    .positive('id phải là số nguyên dương')
    .max(ID_TOI_DA, `id tối đa ${ID_TOI_DA}`),
});

// Cùng giới hạn với form Q02 (routes.js); JSON nên số điện thoại được bỏ hẳn hoặc gửi null
const schemaBenXe = z.object({
  ten: z
    .string({ error: 'Vui lòng nhập tên bến' })
    .trim()
    .min(2, 'Tên bến phải có ít nhất 2 ký tự')
    .max(100, 'Tên bến tối đa 100 ký tự'),
  tinhThanh: z
    .string({ error: 'Vui lòng nhập tỉnh/thành' })
    .trim()
    .min(2, 'Vui lòng nhập tỉnh/thành')
    .max(60, 'Tỉnh/thành tối đa 60 ký tự'),
  diaChi: z
    .string({ error: 'Vui lòng nhập địa chỉ' })
    .trim()
    .min(5, 'Địa chỉ phải có ít nhất 5 ký tự')
    .max(200, 'Địa chỉ tối đa 200 ký tự'),
  soDienThoai: z
    .string({ error: 'Số điện thoại gồm 10 số và bắt đầu bằng 0' })
    .trim()
    .regex(/^(0\d{9})?$/, 'Số điện thoại gồm 10 số và bắt đầu bằng 0')
    .nullish()
    .transform((s) => s || null),
});

/** Bến trong danh sách: đổi số đếm (bigint, pg trả chuỗi) sang số */
const gonBen = ({ soDiem, soTuyen, ...ben }) => ({
  ...ben,
  soDiem: Number(soDiem),
  soTuyen: Number(soTuyen),
});

const khongCoBen = (id) => new AppError(404, 'KHONG_TIM_THAY', `Không có bến xe id ${id}`);

async function danhSach(req, res) {
  const { q, tinhThanh, sapXep, trang, moiTrang } = req.duLieu;
  const loc = { q, tinh: tinhThanh, sapXep };
  // phanTrang (quy ước chung của nhóm) đưa trang vượt quá tongTrang về trang cuối
  const pt = phanTrang({ tong: await truyVan.demBenXe(loc), trang, moiTrang });
  const rows = await truyVan.danhSachBenXe(loc, pt);
  res.json({
    duLieu: rows.map(gonBen),
    phanTrang: { trang: pt.trang, moiTrang, tong: pt.tong, tongTrang: pt.tongTrang },
  });
}

async function chiTiet(req, res) {
  const benXe = await truyVan.chiTietBenXe(req.duLieu.id);
  if (!benXe) throw khongCoBen(req.duLieu.id);
  res.json({ duLieu: benXe });
}

async function them(req, res) {
  const id = await truyVan.themBenXe(req.duLieu);
  res
    .status(201)
    .location(`${GOC}/${id}`)
    .json({ duLieu: await truyVan.chiTietBenXe(id) });
}

async function sua(req, res) {
  const { id, ...benXe } = req.duLieu;
  if (!(await truyVan.suaBenXe(id, benXe))) throw khongCoBen(id);
  res.json({ duLieu: await truyVan.chiTietBenXe(id) });
}

async function xoa(req, res) {
  const ten = await truyVan.xoaBenXe(req.duLieu.id);
  if (ten === null) throw khongCoBen(req.duLieu.id);
  res.status(204).end();
}

/**
 * PUT cần kiểm tra cả :id lẫn body. Gom lỗi của hai phần vào cùng một phản hồi 400,
 * rồi đặt req.duLieu = { id, ...bến } cho handler.
 */
async function kiemTraSua(req, res, next) {
  const [id, body] = await Promise.all([
    schemaId.safeParseAsync(req.params),
    schemaBenXe.safeParseAsync(req.body ?? {}),
  ]);
  if (id.success && body.success) {
    req.duLieu = { ...body.data, id: id.data.id };
    return next();
  }
  const truong = gomLoi([...(id.error?.issues ?? []), ...(body.error?.issues ?? [])]);
  return res.status(400).json({
    loi: { ma: 'DU_LIEU_KHONG_HOP_LE', thongBao: Object.values(truong)[0], truong },
  });
}

const quanTri = canVaiTro('quan_tri');

router.get(GOC, quanTri, kiemTraJson(schemaLoc, 'query'), danhSach);
router.get(`${GOC}/:id`, quanTri, kiemTraJson(schemaId, 'params'), chiTiet);
router.post(GOC, quanTri, kiemTraJson(schemaBenXe), them);
router.put(`${GOC}/:id`, quanTri, kiemTraSua, sua);
router.delete(`${GOC}/:id`, quanTri, kiemTraJson(schemaId, 'params'), xoa);

module.exports = router;
