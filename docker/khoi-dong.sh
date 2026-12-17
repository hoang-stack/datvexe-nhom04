#!/bin/sh
# Chạy mỗi lần container app khởi động: migrate + seed các file mới, rồi chạy server.
set -e
node scripts/db.js khoi-dong
exec node backend/server.js
