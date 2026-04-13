const router = require('express').Router();
const authenticate = require('../middleware/authenticate');
const ctrl = require('../controllers/roomController');
const msgCtrl = require('../controllers/messageController');

router.use(authenticate);

router.get('/', ctrl.list);
router.post('/direct', ctrl.getDirect);
router.post('/group', ctrl.createGroup);
router.get('/:id', ctrl.getOne);
router.patch('/:id', ctrl.update);
router.post('/:id/members', ctrl.addMembers);
router.get('/:id/messages', ctrl.getMessages);
router.post('/:id/messages', msgCtrl.send);

module.exports = router;
