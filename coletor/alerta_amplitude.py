"""Alerta do Termômetro da bolsa no canal do Telegram (@lectnex) e no Discord (#agenda-e-alertas).

No máximo um aviso por pregão, entre 11h30 e 17h30 (Brasília), quando o Ibovespa e as ações andam em sentidos opostos:
  - alta concentrada: Ibovespa +0,5% ou mais com menos de 40% das ações do índice subindo;
  - queda concentrada: Ibovespa −0,5% ou menos com mais de 60% das ações subindo.
Lê data/amplitude.json (coletor/amplitude.py). Estado em data/amplitude-avisos.json. Conteúdo educacional, sem recomendação.
SIMULAR=1 só imprime a mensagem (ignora horário e o aviso já dado).
"""
import json, os, sys
from datetime import datetime, timezone, timedelta

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import telegram as tg  # noqa: E402
import discord_post as dc  # noqa: E402

BRT = timezone(timedelta(hours=-3))
ESTADO = 'data/amplitude-avisos.json'
SIMULAR = os.environ.get('SIMULAR') == '1'
num = lambda v, c=1: f'{abs(v):.{c}f}'.replace('.', ',')


def main():
    a = json.load(open('data/amplitude.json', encoding='utf-8'))
    agora = datetime.now(BRT)
    v, T = a.get('ibov_var'), a.get('total') or 0
    if v is None or T < 50:
        print('Sem variação do Ibovespa ou carteira incompleta.'); return
    if not SIMULAR:
        if a.get('pregao') != agora.date().isoformat() or not ('11:30' <= agora.strftime('%H:%M') <= '17:30'):
            print('Fora da janela do alerta.'); return
        try:
            est = json.load(open(ESTADO, encoding='utf-8'))
        except Exception:
            est = {}
        if est.get('ultimo') == a['pregao']:
            print('Já avisado hoje.'); return
    ps = 100 * a['sobem'] / T
    if v >= 0.5 and ps < 40:
        tit, txt = 'Alta concentrada', (f'O Ibovespa sobe <b>{num(v, 2)}%</b>, mas só <b>{a["sobem"]} de {T}</b> ações do índice ({num(ps, 0)}%) acompanham. '
                                        'Poucas ações de peso puxam o índice; movimento assim costuma ser menos firme.')
    elif v <= -0.5 and ps > 60:
        tit, txt = 'Queda concentrada', (f'O Ibovespa cai <b>{num(v, 2)}%</b>, mas <b>{a["sobem"]} de {T}</b> ações do índice ({num(ps, 0)}%) sobem. '
                                         'A baixa vem de poucas ações de peso, não do mercado todo.')
    else:
        print(f'Sem divergência: Ibovespa {v:+.2f}%, {ps:.0f}% das ações subindo.'); return
    hora = a['atualizado_em'][11:16].replace(':', 'h')
    msg = (f'🌡️ <b>Termômetro da bolsa · {tit}</b>\n\n{txt}\n\n'
           f'Dados das {hora} (atraso de ~15 min). É uma régua do movimento, não recomendação.\n\n'
           f'Acompanhe: {tg.SITE}#termometro')
    if SIMULAR:
        print(msg); return
    ok = (tg.enviar(msg) if tg.TOKEN else False) | dc.postar('agenda-e-alertas', html=msg)
    if ok:
        json.dump({'ultimo': a['pregao'], 'tipo': tit}, open(ESTADO, 'w', encoding='utf-8'), ensure_ascii=False)


if __name__ == '__main__':
    main()
