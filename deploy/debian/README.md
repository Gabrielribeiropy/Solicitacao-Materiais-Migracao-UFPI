# Instalação na VM Debian

O operador entra na VM por SSH conforme a política de acesso da instituição. Os comandos abaixo são executados **na VM**. Ajuste nomes e caminhos com a equipe que administra o servidor.

## Requisitos

- Debian atualizado, Node.js 22 LTS (ou mais novo) com correções de segurança, npm, Git, PostgreSQL, `postgresql-client` (para `pg_dump`) e Nginx.
- Um **subdomínio próprio** com DNS e certificado HTTPS válidos (ex.: `materiais.ccn.ufpi.br`). O sistema usa caminhos na raiz e não funciona dentro de uma subpasta de outro site.
- Saída HTTPS para `registry.npmjs.org` e `cdn.sheetjs.com` durante o `npm ci` (a biblioteca de leitura de Excel vem do site oficial dela).
- Saída SMTP para `smtp.gmail.com:465`, somente se a Direção for ligar os e-mails automáticos.
- Node e PostgreSQL sem portas públicas; só o Nginx recebe acesso externo.

## Código e banco

```bash
sudo useradd --system --no-create-home --shell /usr/sbin/nologin materiais-ccn
sudo install -d -o "$USER" -g materiais-ccn -m 2750 /opt/materiais-ccn
umask 027
git clone https://github.com/Gabrielribeiropy/Solicitacao-Materiais-Migracao-UFPI.git /opt/materiais-ccn/current
cd /opt/materiais-ccn/current
npm ci --omit=dev
npm run check
command -v node
```

Os arquivos `.service` usam `/usr/bin/node`. Se `command -v node` mostrar outro caminho, ajuste os modelos antes de instalá-los. Crie usuário e banco exclusivos, sem colocar senha na linha de comando:

```bash
sudo -u postgres createuser --pwprompt materiais_app
sudo -u postgres createdb --owner=materiais_app materiais_ccn
```

## Configuração privada

O [modelo de ambiente](materiais-ccn.env.example) contém só os nomes. Crie o arquivo privado fora do repositório:

```bash
sudo install -d -o root -g materiais-ccn -m 0750 /etc/materiais-ccn
sudo install -o root -g materiais-ccn -m 0640 deploy/debian/materiais-ccn.env.example /etc/materiais-ccn/materiais-ccn.env
openssl rand -hex 32      # SESSION_SECRET
openssl rand -base64 32   # MAIL_CONFIG_KEY (só se for usar e-mails automáticos)
sudoedit /etc/materiais-ccn/materiais-ccn.env
```

Preencha:

| Variável | Valor |
|---|---|
| `PUBLIC_URL` | Origem HTTPS real, sem barra no fim. Os links de criação de senha usam este endereço. |
| `DATABASE_URL` | `postgresql://materiais_app:SENHA@127.0.0.1:5432/materiais_ccn` |
| `SESSION_SECRET` | Resultado de `openssl rand -hex 32` |
| `MASTER_INITIAL_PASSWORD` | Senha inicial da conta `admin` da Direção (mínimo 10 caracteres) |
| `MAIL_CONFIG_KEY` | Opcional. Resultado de `openssl rand -base64 32` |

`HOST=127.0.0.1`, `PORT=3001` e `TRUST_PROXY=loopback` já vêm no modelo. **Não use** `DEMO_MODE` nem `DEMO_ADMIN_PASSWORD`: são só do ambiente de teste, e o serviço se recusa a iniciar com eles.

Não é preciso conferir o arquivo à mão: os serviços rodam `scripts/verificar-ambiente.mjs` antes de iniciar e registram no `journalctl` o nome da variável com problema (nunca o valor).

## Serviço, cópia diária e HTTPS

```bash
sudo install -o root -g root -m 0644 deploy/debian/materiais-ccn.service /etc/systemd/system/
sudo install -o root -g root -m 0644 deploy/debian/materiais-ccn-migrate.service /etc/systemd/system/
sudo install -o root -g root -m 0644 deploy/debian/materiais-ccn-backup.service /etc/systemd/system/
sudo install -o root -g root -m 0644 deploy/debian/materiais-ccn-backup.timer /etc/systemd/system/
sudo install -d -o materiais-ccn -g materiais-ccn -m 0700 /var/backups/materiais-ccn
sudo systemctl daemon-reload
sudo systemctl start materiais-ccn-migrate.service
sudo journalctl -u materiais-ccn-migrate.service --no-pager | tail -n 20
sudo systemctl enable --now materiais-ccn.service materiais-ccn-backup.timer
sudo systemctl status materiais-ccn.service
```

A migração cria as tabelas, os três tipos de lista e a conta `admin` da Direção no banco **já criado**. Pode ser repetida sem apagar dados.

Inclua [nginx-location.conf](nginx-location.conf) no `server` HTTPS do subdomínio, com certificado administrado pela instituição. Rode `sudo nginx -t` antes de recarregar. O Nginx precisa sobrescrever `X-Real-IP`: é com ele que o sistema limita tentativas de login por pessoa.

## Primeiro acesso e conferência

```bash
curl -fS https://SUBDOMINIO-REAL/api/health
curl -fS -o /dev/null https://SUBDOMINIO-REAL/admin/login
curl -fS -o /dev/null https://SUBDOMINIO-REAL/usuario/login
```

1. Abra `https://SUBDOMINIO-REAL/admin/login` e entre com `admin` e a senha inicial.
2. Em **Configurações → Minha senha**, troque a senha. Depois apague `MASTER_INITIAL_PASSWORD` do arquivo privado.
3. Em **Configurações → Contas da Direção**, crie uma conta para cada pessoa da Direção que vai usar o painel.
4. Cadastre um setor de teste com dois responsáveis, abra os dois links de criação de senha e confira que cada pessoa entra com o próprio login e que o pedido mostra quem enviou.
5. Se for usar e-mails automáticos, ligue em **Configurações → E-mails automáticos** e confira o envio.

Operação do dia a dia, atualização e recuperação de acesso: [OPERACAO.md](../OPERACAO.md).
