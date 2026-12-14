import unittest
from rules import Game, GameError

class RulesTests(unittest.TestCase):
    def game_at(self, pos):
        g = Game(players=[{'name':'甲','pos':pos},{'name':'乙','pos':0}])
        return g

    def test_player_count(self):
        with self.assertRaises(GameError): Game.new(['only one'])
        with self.assertRaises(GameError): Game.new(['a','b','c','d','e'])

    def test_overshoot_retreats_by_full_dice_value(self):
        g=self.game_at(38)
        s=g.roll(forced_dice=5)
        self.assertEqual(g.players[0]['pos'],28)  # 先退到33，再觸發33→28特殊格
        self.assertEqual([e['type'] for e in s['events']], ['roll','retreat','move','special'])
        self.assertEqual(s['events'][1]['from'],38)
        self.assertEqual(s['events'][1]['to'],33)
        self.assertEqual(s['events'][-1]['from'],33)
        self.assertEqual(s['events'][-1]['to'],28)

    def test_turn_order_follows_input_order(self):
        g=Game.new(['先手','後手'])
        self.assertEqual([p['name'] for p in g.players], ['先手','後手'])
        s=g.roll(forced_dice=1)
        self.assertEqual(s['active_player'], '後手')

    def test_normal_move_advances_turn(self):
        g=self.game_at(2)
        s=g.roll(forced_dice=1)
        self.assertEqual(s['current'],1)
        self.assertEqual(s['phase'],'roll')

    def test_special_15_then_quiz_20(self):
        g=self.game_at(14)
        s=g.roll(forced_dice=1)
        self.assertEqual(g.players[0]['pos'],20)
        self.assertEqual(s['phase'],'answer')
        self.assertEqual(s['quiz']['tile'],20)
        self.assertNotIn('answer',s['quiz'])

    def test_wrong_answer_returns_to_pre_roll_position(self):
        g=self.game_at(14)
        g.roll(forced_dice=1)
        s=g.answer('not random')
        self.assertEqual(g.players[0]['pos'],14)
        self.assertEqual(s['phase'],'roll')
        self.assertFalse(s['events'][0]['correct'])

    def test_correct_answer_advances_player(self):
        g=self.game_at(19)
        g.roll(forced_dice=1)
        s=g.answer('random')
        self.assertEqual(g.players[0]['pos'],20)
        self.assertEqual(s['current'],1)

    def test_exact_finish_wins(self):
        g=self.game_at(39)
        s=g.roll(forced_dice=1)
        self.assertEqual(s['winner'],'甲')
        self.assertEqual(s['phase'],'finished')

    def test_stale_version_rejected(self):
        g=self.game_at(2)
        g.roll(expected_version=0,forced_dice=1)
        with self.assertRaises(GameError): g.roll(expected_version=0,forced_dice=1)

if __name__=='__main__': unittest.main()
