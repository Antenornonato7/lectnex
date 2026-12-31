"""Manda o texto de TEXTO para o chat privado do Telegram (TELEGRAM_ADMIN_CHAT_ID). Usado pelo workflow "Alerta de falha"."""
import json
import os
import sys
import time
import urllib.error
import urllib.request

token = os.environ.get('TELEGRAM_BOT_TOKEN', '').strip()
chat = os.environ.get('TELEGRAM_ADMIN_CHAT_ID', '').strip()
texto = os.environ.get('TEXTO', '').strip()[:3900]
print(texto)
if not (token and chat) or chat.startswith('@'):
    print('::warning::Sem TELEGRAM_ADMIN_CHAT_ID (chat privado): alerta não enviado.')
    sys.exit(0)
req = urllib.request.Request(f'https://api.telegram.org/bot{token}/sendMessage',
                             data=json.dumps({'chat_id': chat, 'text': texto, 'disable_web_page_preview': True}).encode(),
                             headers={'Content-Type': 'application/json'})
# O Relógio manda este aviso uma vez só: se a rede falhar por um instante, tenta de novo antes de desistir.
for pausa in (0, 5, 20):
    time.sleep(pausa)
    try:
        urllib.request.urlopen(req, timeout=20).read()
        print('Alerta enviado.')
        break
    except urllib.error.HTTPError as ex:
        erro = f'Telegram respondeu HTTP {ex.code}'
        if ex.code < 500 and ex.code != 429:   # recusa de verdade (chave ou chat errado): repetir não adianta
            print(f'::error::{erro}')
            sys.exit(1)
    except OSError as ex:
        erro = f'Telegram não respondeu ({ex.__class__.__name__})'
    print(f'::warning::{erro}')
else:
    print(f'::error::{erro}')
    sys.exit(1)
