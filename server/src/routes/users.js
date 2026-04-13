const router = require('express').Router();
const authenticate = require('../middleware/authenticate');
const ctrl = require('../controllers/roomController');

router.use(authenticate);
router.get('/search', ctrl.searchUsers);

module.exports = router;
