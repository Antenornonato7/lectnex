#!/usr/bin/env python3
"""Páginas do cartão do WhatsApp do Lectnex Business: uma por link e por profissão.

O WhatsApp lê só as etiquetas prontas da página (não roda código), e o código do cliente vem depois do # e não chega ao
servidor. Por isso cada profissão tem um endereço: ok/<profissão>/ (aprovar o preço), marcar/<profissão>/ (marcar horário),
combinado/<profissão>/ e orcamento/<profissão>/ (o Combinado). Todas abrem a mesma tela de pro/business/ (pelo <base>).
O cartão é igual para todos os clientes: sem nome, serviço, preço nem horário.

Uso: python3 scripts/cartoes_business.py             escreve as páginas
     python3 scripts/cartoes_business.py --conferir  falha se alguma página não bate com a tabela
Trocou uma imagem? Suba o número dela em VERSAO_IMG: o WhatsApp guarda a antiga.
"""
import os
import re
import sys

R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SITE = 'https://lectnex.com.br'
VERSAO_IMG = {}   # ex.: {'combinado-frete': 2}; quem não está aqui usa 1
CONFERIR, HORAS = 'Toque para conferir e responder.', 'Toque para ver os horários livres.'
ACEITAR = 'Toque para conferir e aceitar.'
# pasta: (tela de pro/business, prefixo da imagem, frase da imagem, {profissão: (título, texto, o que a imagem mostra)})
PAGINAS = {
    'ok': ('aprovar', '', 'Confira o preço e responda', {
        'mecanico': ('Preço do conserto do seu carro', CONFERIR, 'Carro no elevador da oficina'),
        'encanador': ('Preço do serviço de encanador', CONFERIR, 'Cano da pia pingando'),
        'costureira': ('Preço da sua costura', CONFERIR, 'Vestido no manequim, tesoura e linha'),
        'pintor': ('Preço da sua pintura', CONFERIR, 'Rolo pintando a parede de verde'),
        'tecnico': ('Preço do conserto do seu aparelho', CONFERIR, 'Celular com a tela trincada e celular consertado'),
    }),
    'marcar': ('marcar', 'marcar-', None, {
        'cabeleireiro': ('Horário para o seu cabelo', HORAS, 'Mulher de cabelo comprido. Escolha o seu horário'),
        'manicure': ('Horário para as suas unhas', HORAS, 'Mão com unhas vermelhas. Escolha o seu horário'),
        'esteticista': ('Horário para a sua sessão', HORAS, 'Toalhas e creme. Escolha a hora da sua sessão'),
        'professor': ('Horário para a sua aula', HORAS, 'Lousa, globo e lápis de cor. Escolha a hora da sua aula'),
        'diarista': ('Dia para a sua faxina', 'Toque para ver os dias livres.', 'Sala limpa e arrumada. Escolha o dia da sua faxina'),
    }),
    'combinado': ('combinado', 'combinado-', 'Confira o combinado', {
        'cabeleireiro': ('Combinado do seu cabelo', ACEITAR, 'Secador, pente e tesoura'),
        'barbeiro': ('Combinado do seu corte', ACEITAR, 'Homem de barba feita na cadeira do barbeiro'),
        'manicure': ('Regras do atendimento das unhas', 'Toque para ler e aceitar.', 'Esmaltes, alicate e lixa', 'Confira as regras'),
        'esteticista': ('Combinado das suas sessões', ACEITAR, 'Toalhas e pote de creme'),
        'motorista': ('Combinado da sua viagem', ACEITAR, 'Carro prata'),
        'entregador': ('Combinado das suas entregas', ACEITAR, 'Moto com baú, capacete e mochila de entrega'),
        'diarista': ('Combinado da sua faxina', ACEITAR, 'Balde com produtos de limpeza e luvas'),
        'marmita': ('Combinado das suas marmitas', ACEITAR, 'Três marmitas prontas'),
        'roupas': ('Combinado das suas roupas', ACEITAR, 'Arara de roupas e sacolas'),
        'professor': ('Combinado das suas aulas', ACEITAR, 'Livros, maçã e lápis de cor'),
        'confeitaria': ('Combinado da sua encomenda', ACEITAR, 'Bolo com flores, brigadeiro e fatia de bolo'),
        'salgados': ('Combinado dos seus salgados', ACEITAR, 'Coxinhas na bandeja'),
        'lanches': ('Combinado dos seus lanches', ACEITAR, 'Hambúrguer e batata frita'),
        'sobrancelha': ('Combinado de sobrancelha e cílios', ACEITAR, 'Olho com sobrancelha e cílios feitos'),
        'costureira': ('Combinado da sua costura', ACEITAR, 'Máquina de costura, fita métrica e tesoura'),
        'cuidador': ('Combinado dos plantões', ACEITAR, 'Cuidadora ao lado de uma senhora'),
        'cosmeticos': ('Combinado do seu pedido', ACEITAR, 'Batom, perfume e creme'),
        'personal': ('Combinado dos seus treinos', ACEITAR, 'Homem levantando peso'),
    }),
    'orcamento': ('combinado', 'combinado-', 'Confira o orçamento', {
        'frete': ('Orçamento do seu frete', ACEITAR, 'Caminhão aberto com a mudança'),
        'pedreiro': ('Orçamento da sua obra', ACEITAR, 'Casa em construção e tijolos'),
        'eletricista': ('Orçamento do serviço de eletricista', ACEITAR, 'Planta da casa com as luzes acesas, lâmpada e disjuntor'),
        'mecanico': ('Orçamento do seu carro', ACEITAR, 'Chaves de boca e disco de freio'),
        'pintor': ('Orçamento da sua pintura', ACEITAR, 'Latas de tinta, pincel e cartela de cores'),
        'tecnico': ('Orçamento do seu aparelho', ACEITAR, 'Notebook e chip'),
        'encanador': ('Orçamento do serviço de encanador', ACEITAR, 'Torneira pingando e chave de cano'),
        'ar': ('Orçamento do ar-condicionado', ACEITAR, 'Ar-condicionado e floco de neve'),
    }),
}


def pagina(pasta, prof):
    tela, pre, frase, profs = PAGINAS[pasta]
    titulo, texto, mostra = profs[prof][:3]
    frase = profs[prof][3] if len(profs[prof]) > 3 else frase
    img, url = pre + prof, f'{SITE}/{pasta}/{prof}/'
    molde = open(f'{R}/pro/business/{tela}/index.html', encoding='utf-8').read()
    cartao = f'''<title>{titulo}</title>
<meta name="description" content="{texto}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Lectnex Business">
<meta property="og:locale" content="pt_BR">
<meta property="og:title" content="{titulo}">
<meta property="og:description" content="{texto}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{SITE}/assets/og/business/{img}.jpg?v={VERSAO_IMG.get(img, 1)}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="{mostra}{'. ' + frase if frase else ''}.">
<meta name="twitter:card" content="summary_large_image">'''
    base = f'''<meta charset="utf-8">
<!-- Feita por scripts/cartoes_business.py, a partir de pro/business/{tela}/index.html: não edite aqui. -->
<base href="../../pro/business/{tela}/">'''
    for de, para in ((r'<meta charset="utf-8">', base), (r'<title>[^<]*</title>', cartao), (r"base-uri 'none'", "base-uri 'self'")):
        molde, n = re.subn(de, lambda _: para, molde)
        assert n == 1, f'{tela}: esperava um {de}, achei {n}'
    return molde


def main():
    conferir, ruins, n = '--conferir' in sys.argv, [], 0
    for pasta, dados in PAGINAS.items():
        for prof in dados[3]:
            n += 1
            arq, novo = f'{R}/{pasta}/{prof}/index.html', pagina(pasta, prof)
            img = f'{R}/assets/og/business/{dados[1]}{prof}.jpg'
            if not os.path.exists(img):
                ruins.append(f'falta a imagem {os.path.relpath(img, R)}')
            if conferir:
                if not os.path.exists(arq) or open(arq, encoding='utf-8').read() != novo:
                    ruins.append(f'{pasta}/{prof}/index.html não bate: rode python3 scripts/cartoes_business.py')
            else:
                os.makedirs(os.path.dirname(arq), exist_ok=True)
                open(arq, 'w', encoding='utf-8').write(novo)
    for x in ruins:
        print('::error::' + x)
    print(f'Cartões do WhatsApp: {n} páginas, {len(ruins)} problema(s)')
    sys.exit(1 if ruins else 0)


if __name__ == '__main__':
    main()
