"""幸運闖關棋規則核心。規則依使用者提供的四頁 Python 程式附件重建。"""
from dataclasses import dataclass, field
import random

RULE_VERSION = 'paper-design-aligned-1.1'
MAX_CHAIN = 12

QUIZ_BANK = {
    7: {'question': '【運算思維題】將複雜問題拆解成小問題的過程稱為什麼？',
        'choices': ['(A) 演算法', '(B) 問題拆解', '(C) 模式識別'], 'answer': 'B'},
    13: {'question': '【常識題】幾歲可以投公投？', 'choices': [], 'answer': '18歲'},
    20: {'question': '【程式基礎題】在 Python 中，用來產生隨機亂數的內建模組名稱是什麼？', 'choices': [], 'answer': 'random'},
    26: {'question': '【常識題】台灣最高的山峰是哪一座？', 'choices': [], 'answer': '玉山'},
    34: {'question': '【計算題】7 × 8 + 4 等於多少？', 'choices': [], 'answer': '60'},
}

SPECIAL_MOVES = {
    6: {'to': 10, 'label': '順著箭頭前進至第 10 格！', 'kind': 'boost'},
    15: {'to': 20, 'label': '幸運加速！向前移動 5 格！', 'kind': 'boost'},
    17: {'to': 22, 'label': '順著箭頭前進至第 22 格！', 'kind': 'boost'},
    25: {'to': 20, 'label': '踩到陷阱！向後退 5 格！', 'kind': 'trap'},
    30: {'to': 35, 'label': '幸運加速！向前移動 5 格！', 'kind': 'boost'},
    33: {'to': 28, 'label': '順著箭頭滑落回第 28 格！', 'kind': 'trap'},
    37: {'to': 32, 'label': '踩到陷阱！向後退 5 格！', 'kind': 'trap'},
}


class GameError(Exception):
    pass


def normalize_answer(value):
    return str(value or '').strip().casefold().replace(' ', '')


@dataclass
class Game:
    players: list
    current: int = 0
    round_no: int = 1
    phase: str = 'roll'
    version: int = 0
    winner: int | None = None
    pending_quiz: int | None = None
    last_roll: dict | None = None
    events: list = field(default_factory=list)
    log: list = field(default_factory=list)
    rng: object = field(default_factory=random.Random)

    @classmethod
    def new(cls, names, rng=None):
        if not isinstance(names, list) or not 2 <= len(names) <= 4:
            raise GameError('玩家人數必須為 2～4 人。')
        cleaned = []
        for i, name in enumerate(names, 1):
            name = str(name or '').strip()[:12] or f'玩家{i}'
            cleaned.append({'name': name, 'pos': 0})
        # 紙本規則：玩家自行決定順序；依輸入名稱的排列順序輪流。
        return cls(players=cleaned, rng=rng or random.Random())

    @property
    def active_player(self):
        return self.players[self.current]

    def _check_version(self, expected):
        if expected is not None and expected != self.version:
            raise GameError('操作版本已過期，已同步最新棋面，請重新操作。')

    def roll(self, expected_version=None, forced_dice=None):
        self._check_version(expected_version)
        if self.phase != 'roll' or self.winner is not None:
            raise GameError('目前不是擲骰階段。')
        player = self.active_player
        old = player['pos']
        dice = forced_dice if forced_dice is not None else self.rng.randint(1, 6)
        if not isinstance(dice, int) or not 1 <= dice <= 6:
            raise GameError('骰子點數必須介於 1～6。')
        raw = old + dice
        new = raw
        events = [{'type': 'roll', 'player': player['name'], 'from': old, 'to': raw, 'dice': dice}]
        if raw > 40:
            # 紙本第 3 頁寫明「依照點數退後」：超過終點時，從原位置往後退本次骰點。
            new = old - dice
            events.append({'type': 'retreat', 'from': old, 'to': new, 'dice': dice,
                           'text': f'本次點數會超過第 40 格，依骰子點數後退 {dice} 格。'})
        player['pos'] = new
        events.append({'type': 'move', 'from': old, 'to': new})
        self.last_roll = {'player': player['name'], 'dice': dice, 'from': old, 'landed': new}
        if new == 40:
            self.winner = self.current
            self.phase = 'finished'
            events.append({'type': 'win', 'player': player['name'], 'at': 40})
        else:
            self._resolve_events(old, events)
            if self.phase == 'roll' and self.winner is None:
                self._advance_or_finish()
        self.events = events
        self.version += 1
        return self.public_state()

    def _resolve_events(self, old_pos, events):
        for _ in range(MAX_CHAIN):
            pos = self.active_player['pos']
            if pos in SPECIAL_MOVES:
                move = SPECIAL_MOVES[pos]
                target = move['to']
                events.append({'type': 'special', 'from': pos, 'to': target,
                               'kind': move['kind'], 'text': move['label']})
                self.active_player['pos'] = target
                if target == 40:
                    self.winner = self.current
                    self.phase = 'finished'
                    events.append({'type': 'win', 'player': self.active_player['name'], 'at': 40})
                    return
                continue
            if pos in QUIZ_BANK:
                self.pending_quiz = pos
                self.phase = 'answer'
                events.append({'type': 'quiz', 'tile': pos, 'question': QUIZ_BANK[pos]['question']})
            return
        # 防止地圖資料錯誤造成無限循環；回退至擲骰前位置並記錄保護事件。
        self.active_player['pos'] = old_pos
        self.phase = 'roll'
        events.append({'type': 'chain_guard', 'text': '特殊格連鎖超過安全上限，已回復擲骰前位置。'})

    def answer(self, answer, expected_version=None):
        self._check_version(expected_version)
        if self.phase != 'answer' or self.pending_quiz not in QUIZ_BANK:
            raise GameError('目前沒有待回答的題目。')
        tile = self.pending_quiz
        correct = normalize_answer(answer) == normalize_answer(QUIZ_BANK[tile]['answer'])
        player = self.active_player
        if correct:
            self.events = [{'type': 'answer', 'correct': True, 'tile': tile,
                            'text': '回答正確！成功留在目前位置。'}]
        else:
            before = player['pos']
            # 原始程式把錯答退回擲骰前的 old_pos，而不是問答格前一格。
            player['pos'] = self.last_roll['from']
            self.events = [{'type': 'answer', 'correct': False, 'tile': tile,
                            'from': before, 'to': player['pos'],
                            'text': f'回答錯誤，棋子退回第 {player["pos"]} 格。'}]
        self.pending_quiz = None
        self._advance_or_finish()
        self.version += 1
        return self.public_state()

    def _advance_or_finish(self):
        if self.winner is not None:
            self.phase = 'finished'
            return
        self.current += 1
        if self.current >= len(self.players):
            self.current = 0
            self.round_no += 1
        self.phase = 'roll'

    def public_state(self):
        quiz = None
        if self.phase == 'answer' and self.pending_quiz:
            q = QUIZ_BANK[self.pending_quiz]
            quiz = {'tile': self.pending_quiz, 'question': q['question'], 'choices': q['choices']}
        return {
            'started': True, 'rule_version': RULE_VERSION, 'version': self.version,
            'players': [{'name': p['name'], 'pos': p['pos']} for p in self.players],
            'current': self.current, 'active_player': self.active_player['name'],
            'round': self.round_no, 'phase': self.phase,
            'winner': self.players[self.winner]['name'] if self.winner is not None else None,
            'quiz': quiz, 'last_roll': self.last_roll, 'events': self.events,
            'special_moves': {str(k): v['to'] for k, v in SPECIAL_MOVES.items()},
            'quiz_tiles': sorted(QUIZ_BANK.keys()),
        }
