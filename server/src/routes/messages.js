const router = require('express').Router();
const authenticate = require('../middleware/authenticate');
const ctrl = require('../controllers/messageController');

router.use(authenticate);
router.delete('/:id', ctrl.remove);

module.exports = router;
