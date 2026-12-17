const { Router } = require('express');
const { z } = require('zod');
const phanTrang = require('../../lib/phan-trang');
const { kiemTraJson } = require('../../middlewares/kiem-tra');
const { canVaiTro } = require('./phan-quyen');
const { moiNhanVien, loiMoiNhanVien } = require('./nguoi-dung');
const truyVan = require('./truy-van');

const GOC = '/api/quan-tri/nguoi-dung';
const CHI_TIET = `${GOC}/:id`;
const schemaId = z.object({
  id: z
    .string()
    .regex(/^\d+$/, 'ID phải là số nguyên dương')
    .pipe(z.coerce.number().int().min(1).max(2147483647)),
});

function traLoiTruong(res, { status, ma, truong, thongBao }) {
  return res.status(status).json({ loi: { ma, thongBao, truong: { [truong]: thongBao } } });
}

module.exports = ({ oVaiTro, oTrangThai, schemaNhanVien, schemaVaiTro }) => {
  const router = Router();
  const schemaLoc = z.object({
    q: z.string().trim().max(100, 'Từ khóa tối đa 100 ký tự').default(''),
    vaiTro: oVaiTro.optional(),
    trangThai: oTrangThai.optional(),
    sapXep: z.enum(['moi-nhat', 'cu-nhat']).default('moi-nhat'),
    trang: z.coerce.number().int().min(1).default(1),
    moiTrang: z.coerce.number().int().min(1).max(100).default(20),
  });

  const quanTri = [
    (req, res, next) => {
      res.set('Cache-Control', 'no-store');
      next();
    },
    ...canVaiTro('quan_tri'),
  ];

  router.get(GOC, quanTri, kiemTraJson(schemaLoc, 'query'), async (req, res) => {
    const { trang, moiTrang, vaiTro = '', trangThai = '', ...loc } = req.duLieu;
    const boLoc = { ...loc, vaiTro, trangThai };
    const pt = phanTrang({ tong: await truyVan.demNguoiDung(boLoc), trang, moiTrang });
    res.json({
      duLieu: await truyVan.danhSachNguoiDung(boLoc, pt),
      phanTrang: { trang: pt.trang, moiTrang, tong: pt.tong, tongTrang: pt.tongTrang },
    });
  });

  router.get(CHI_TIET, quanTri, kiemTraJson(schemaId, 'params'), async (req, res) => {
    res.json({ duLieu: await truyVan.chiTietNguoiDung(req.duLieu.id) });
  });

  router.post(GOC, quanTri, kiemTraJson(schemaNhanVien), async (req, res) => {
    try {
      const { hoSo } = await moiNhanVien(req.duLieu, req.session.nguoiDung.id);
      return res.status(201).location(`${GOC}/${hoSo.id}`).json({ duLieu: hoSo });
    } catch (loi) {
      const loiTruong = loiMoiNhanVien[loi.constraint];
      if (!loiTruong) throw loi;
      return traLoiTruong(res, loiTruong);
    }
  });

  router.put(
    CHI_TIET,
    quanTri,
    kiemTraJson(schemaId, 'params'),
    (req, res, next) => {
      res.locals.idNguoiDung = req.duLieu.id;
      next();
    },
    kiemTraJson(schemaVaiTro),
    async (req, res) => {
      try {
        const hoSo = await truyVan.capNhatNguoiDung(
          req.session.nguoiDung.id,
          res.locals.idNguoiDung,
          req.duLieu,
        );
        return res.json({ duLieu: hoSo });
      } catch (loi) {
        if (loi.constraint !== 'nguoi_dung_ben_xe_id_fkey') throw loi;
        return traLoiTruong(res, loiMoiNhanVien[loi.constraint]);
      }
    },
  );

  router.delete(CHI_TIET, quanTri, kiemTraJson(schemaId, 'params'), async (req, res) => {
    await truyVan.xoaNguoiDung(req.session.nguoiDung.id, req.duLieu.id);
    res.status(204).end();
  });

  return router;
};
