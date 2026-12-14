// express 모듈 불러오기
const express = require('express');
// 라우터 생성
const router = express.Router();
// mysql 모듈 불러오기
const dbConn = require('../db/dbConnect');

// 글쓰기 라우팅 설정 (/board/write)
router.route('/write')
.get((req, res) => {
    res.render('write');
})
.post(async (req, res) => {
    // post data 얻기
    const { userid, title, content } = req.body;
    
    // 필수값 입력 확인
    if (!userid || !title || !content) {
        return res.status(400).send('필수값이 입력되지 않았습니다.');
    }

    // 글 등록 처리
    try {
        const sql = `INSERT INTO board VALUES (NULL, ?, ?, ?, 0, now(), '')`;
        const [results] = await dbConn.query(sql, [userid, title, content]);
        
        console.log('글 등록 성공:', results);
        return res.render('write_res', { error: false });
    } catch (err) {
        console.error('쿼리 실행 오류:', err);
        return res.render('write_res', { error: true });
    }
});

module.exports = router;