// express 모듈 불러오기
const express = require('express');
// 라우터 생성
const router = express.Router();
// mysql 모듈 불러오기
const dbConn = require('../db/dbConnect');

// 로그인 여부 확인
router.use((req, res, next) => {
    if (!req.session.userid) {
        return res.redirect('/users/login');
    }
    next();
});

// 글쓰기 라우팅 설정 (/board/write)
router.route('/write')
.get((req, res) => {
    res.render('write', {
        userid: req.session.userid
    });
})
.post(async (req, res) => {
    // post data 얻기
    const userid = req.session.userid;
    const { title, content } = req.body;
    
    // 필수값 입력 확인
    if (!userid || !title || !content) {
        return res.status(400).send('필수값이 입력되지 않았습니다.');
    }

    // 글 등록 처리
    try {
        const sql = `INSERT INTO board VALUES (NULL, ?, ?, ?, 0, now(), '')`;
        const [results] = await dbConn.query(sql, [userid, title, content]);
        
        console.log('글 등록 성공:', results);
        return res.redirect('/board/list');
    } catch (err) {
        console.error('쿼리 실행 오류:', err);
        return res.render('write_res', { error: true });
    }
});
// 게시판 목록
router.get('/list', async (req, res) => {
    const pageSize = 5;
    // 검색 및 정렬 설정
    const keyword = typeof req.query.keyword === 'string'
    ? req.query.keyword.trim()
    : '';

    const sort = typeof req.query.sort === 'string'
    ? req.query.sort
    : 'latest';

    const sortOptions = {
    latest: 'idx DESC',
    oldest: 'idx ASC',
    hit: 'hit DESC, idx DESC'
};

    const orderBy = Object.hasOwn(sortOptions, sort)
    ? sortOptions[sort]
    : sortOptions.latest;

    let where = '';
    let params = [];

    if (keyword) {
    where = 'WHERE title LIKE ? OR content LIKE ? OR userid LIKE ?';

    params = [
        '%' + keyword + '%',
        '%' + keyword + '%',
        '%' + keyword + '%'
    ];
}
    const requestedPage = Number(req.query.page);
    let page = Number.isSafeInteger(requestedPage)
        && requestedPage > 0 ? requestedPage : 1;

    try {
    // 전체 게시글 개수 확인
       const [countRows] = await dbConn.query(
           `SELECT COUNT(*) AS total FROM board ${where}`,
           params
    );

        const total = Number(countRows[0].total);
        const totalPages = Math.max(1, Math.ceil(total / pageSize));

        page = Math.min(page, totalPages);
        const offset = (page - 1) * pageSize;

    // 게시글 목록 조회
    const [rows] = await dbConn.query(
        `SELECT idx, userid, title, hit, reg_date
        FROM board ${where}
        ORDER BY ${orderBy}
        LIMIT ? OFFSET ?`,
       [...params, pageSize, offset]
    );

       return res.render('list', {
        rows: rows,
        page: page,
        totalPages: totalPages,
        total: total,
        userid: req.session.userid,
        name: req.session.name,
        keyword: keyword,
        sort: Object.hasOwn(sortOptions, sort) ? sort : 'latest'
    });

    } catch (err) {
        console.error('목록 조회 오류:', err.code);
        return res.status(500).send('게시글 목록 조회 오류');
    }
});
// 글보기
router.get('/view/:idx', async (req, res) => {
    const idx = Number(req.params.idx);
    const requestedPage = Number(req.query.page);
    const page = Number.isSafeInteger(requestedPage)
        && requestedPage > 0 ? requestedPage : 1;

    if (!Number.isSafeInteger(idx) || idx <= 0) {
        return res.status(400).send('잘못된 게시글 번호입니다.');
    }

    try {
        // 게시글 조회
        const [rows] = await dbConn.query(
            'SELECT * FROM board WHERE idx = ?',
            [idx]
        );

        // 게시글 존재 여부 확인
        if (rows.length === 0) {
            return res.status(404).send('게시글이 존재하지 않습니다.');
        }

        const post = rows[0];

        // 로그인한 사용자와 작성자가 다른 경우 조회수 증가
        if (post.userid !== req.session.userid) {
            await dbConn.query(
                'UPDATE board SET hit = hit + 1 WHERE idx = ? AND userid <> ?',
                [idx, req.session.userid]
            );
        }

        // 최신 게시글 정보 조회
        const [updatedRows] = await dbConn.query(
            'SELECT * FROM board WHERE idx = ?',
            [idx]
        );

        if (updatedRows.length === 0) {
            return res.status(404).send('게시글이 존재하지 않습니다.');
        }

        return res.render('view', {
    
        post: updatedRows[0],
        page: page,
        userid: req.session.userid,
        keyword: typeof req.query.keyword === 'string'
            ? req.query.keyword : '',
        sort: ['latest', 'oldest', 'hit'].includes(req.query.sort)
            ? req.query.sort : 'latest'
    });

    } catch (err) {
        console.error('글보기 오류:', err.code);
        return res.status(500).send('게시글 조회 오류');
    }
});
// 글수정 페이지
router.get('/modify/:idx', async (req, res) => {
    const idx = Number(req.params.idx);
    const requestedPage = Number(req.query.page);
    const page = Number.isSafeInteger(requestedPage)
        && requestedPage > 0 ? requestedPage : 1;

    if (!Number.isSafeInteger(idx) || idx <= 0) {
        return res.status(400).send('잘못된 게시글 번호입니다.');
    }

    try {
        const [rows] = await dbConn.query(
            'SELECT * FROM board WHERE idx = ?',
            [idx]
        );

        if (rows.length === 0) {
            return res.status(404).send('게시글이 존재하지 않습니다.');
        }

        const post = rows[0];

        if (post.userid !== req.session.userid) {
            return res.status(403).send('수정 권한이 없습니다.');
        }

        return res.render('modify', {
            post: post,
            page: page
        });

    } catch (err) {
        console.error('글수정 페이지 오류:', err.code);
        return res.status(500).send('게시글 조회 오류');
    }
});
// 글수정 처리
router.post('/modify/:idx', async (req, res) => {
    const idx = Number(req.params.idx);
    const { title, content } = req.body;
    const userid = req.session.userid;

    const requestedPage = Number(req.body.page);
    const page = Number.isSafeInteger(requestedPage)
        && requestedPage > 0 ? requestedPage : 1;

    if (!Number.isSafeInteger(idx) || idx <= 0) {
        return res.status(400).send('잘못된 게시글 번호입니다.');
    }

    if (typeof title !== 'string' ||
        typeof content !== 'string' ||
        !title.trim() || !content.trim() ||
        title.length > 256) {
        return res.status(400).send('제목과 내용을 확인해주세요.');
    }

    try {
        const [results] = await dbConn.query(
            'UPDATE board SET title = ?, content = ? WHERE idx = ? AND userid = ?',
            [title, content, idx, userid]
        );

        if (results.affectedRows === 0) {
            return res.status(403).send('수정 권한이 없습니다.');
        }

        return res.redirect('/board/list?page=' + page);

    } catch (err) {
        console.error('글수정 처리 오류:', err.code);
        return res.status(500).send('게시글 수정 오류');
    }
});
// 글삭제 확인 페이지
router.get('/delete/:idx', async (req, res) => {
    const idx = Number(req.params.idx);
    const requestedPage = Number(req.query.page);
    const page = Number.isSafeInteger(requestedPage)
        && requestedPage > 0 ? requestedPage : 1;

    if (!Number.isSafeInteger(idx) || idx <= 0) {
        return res.status(400).send('잘못된 게시글 번호입니다.');
    }

    try {
        const [rows] = await dbConn.query(
            'SELECT * FROM board WHERE idx = ?',
            [idx]
        );

        if (rows.length === 0) {
            return res.status(404).send('게시글이 존재하지 않습니다.');
        }

        const post = rows[0];

        // 작성자 본인인지 확인
        if (post.userid !== req.session.userid) {
            return res.status(403).send('삭제 권한이 없습니다.');
        }

        return res.render('delete', {
            post: post,
            page: page
        });

    } catch (err) {
        console.error('글삭제 페이지 오류:', err.code);
        return res.status(500).send('게시글 조회 오류');
    }
});

// 글삭제 처리
router.post('/delete/:idx', async (req, res) => {
    const idx = Number(req.params.idx);
    const userid = req.session.userid;
    const requestedPage = Number(req.body.page);
    const page = Number.isSafeInteger(requestedPage)
        && requestedPage > 0 ? requestedPage : 1;

    if (!Number.isSafeInteger(idx) || idx <= 0) {
        return res.status(400).send('잘못된 게시글 번호입니다.');
    }

    try {
        // 작성자 본인의 게시글만 삭제
        const [results] = await dbConn.query(
            'DELETE FROM board WHERE idx = ? AND userid = ?',
            [idx, userid]
        );

        if (results.affectedRows === 0) {
            return res.status(403).send('게시글을 삭제할 수 없습니다.');
        }

        return res.redirect('/board/list?page=' + page);

    } catch (err) {
        console.error('글삭제 처리 오류:', err.code);
        return res.status(500).send('게시글 삭제 오류');
    }
});
module.exports = router;