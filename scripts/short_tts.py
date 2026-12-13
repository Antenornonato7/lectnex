"""Narração dos Shorts didáticos com voz neural grátis e de código aberto (Piper, voz pt_BR "faber").
Lê shorts/<nome>.json ({"falas": [{"texto": "..."}]}) e grava <saida>/NN.wav + tempos.json (duração de cada fala).
Uso: python3 scripts/short_tts.py shorts/pl.json pasta_saida modelo.onnx"""
import json
import os
import subprocess
import sys
import wave

roteiro, saida, modelo = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(saida, exist_ok=True)
R = json.load(open(roteiro, encoding='utf-8'))
tempos = []
for i, f in enumerate(R['falas']):
    arq = os.path.join(saida, f'{i:02d}.wav')
    fala = f.get('fala') or f['texto']  # "fala" permite escrever números por extenso para a voz
    subprocess.run(['piper', '--model', modelo, '--output-file', arq, '--length-scale', str(R.get('ritmo', 0.92)), '--sentence-silence', '0.15'],
                   input=fala.encode('utf-8'), check=True)
    with wave.open(arq) as w:
        tempos.append(round(w.getnframes() / w.getframerate(), 3))
json.dump({'tempos': tempos}, open(os.path.join(saida, 'tempos.json'), 'w'))
print('ok', len(tempos), 'falas', round(sum(tempos), 1), 's')
