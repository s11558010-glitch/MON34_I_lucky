from flask import Flask, jsonify, render_template, request, session
from rules import Game, GameError
import secrets

app = Flask(__name__)
app.secret_key = secrets.token_hex(32)
GAMES = {}


def current_game():
    gid = session.get('game_id')
    return GAMES.get(gid) if gid else None


def response(game, message=None, status=200):
    payload = game.public_state()
    if message:
        payload['message'] = message
    return jsonify(payload), status


@app.get('/')
def index():
    return render_template('index.html')


@app.get('/api/state')
def state():
    game = current_game()
    if not game:
        return jsonify({'started': False}), 200
    return response(game)


@app.post('/api/start')
def start():
    data = request.get_json(silent=True) or {}
    names = data.get('players', [])
    try:
        game = Game.new(names)
    except GameError as exc:
        return jsonify({'error': str(exc)}), 400
    gid = secrets.token_urlsafe(18)
    GAMES[gid] = game
    session['game_id'] = gid
    return response(game, '嘉年華開幕！依照開局輸入順序輪流進行。')


@app.post('/api/roll')
def roll():
    game = current_game()
    if not game:
        return jsonify({'error': '尚未開局。'}), 409
    data = request.get_json(silent=True) or {}
    try:
        game.roll(expected_version=data.get('version'))
    except GameError as exc:
        return response(game, str(exc), 409)
    return response(game)


@app.post('/api/answer')
def answer():
    game = current_game()
    if not game:
        return jsonify({'error': '尚未開局。'}), 409
    data = request.get_json(silent=True) or {}
    try:
        game.answer(data.get('answer', ''), expected_version=data.get('version'))
    except GameError as exc:
        return response(game, str(exc), 409)
    return response(game)


@app.post('/api/restart')
def restart():
    GAMES.pop(session.get('game_id'), None)
    session.pop('game_id', None)
    return jsonify({'started': False, 'message': '已返回開局畫面。'})


@app.get('/api/rules')
def rules():
    from rules import RULE_VERSION, SPECIAL_MOVES, QUIZ_BANK
    return jsonify({'version': RULE_VERSION,
                    'special_moves': {str(k): v['to'] for k, v in SPECIAL_MOVES.items()},
                    'quiz_tiles': sorted(QUIZ_BANK.keys()),
                    'notes': ['40格剛好抵達即獲勝；若本次骰點會超過40格，從原位置依骰子點數後退。',
                              '落在特殊移動格後持續檢查新位置事件；落到問答格需作答。',
                              '玩家順序依開局輸入順序；答錯退回擲骰前的位置。']})


if __name__ == '__main__':
    app.run(host='127.0.0.1', port=5000, debug=True)
