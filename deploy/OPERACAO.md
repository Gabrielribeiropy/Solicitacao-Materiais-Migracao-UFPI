# Operação e atualizações

## Quem acessa

- **Direção do CCN:** entra em `/admin/login`. Cada pessoa da Direção tem a própria conta, criada em **Configurações → Contas da Direção**. Uma conta não pode remover a si mesma, e sempre sobra pelo menos uma.
- **Setores:** entram em `/usuario/login`. Cada setor tem até duas pessoas com acesso (responsável principal e segundo responsável), cada uma com login e senha próprios. O pedido, o PDF e as Movimentações registram o nome de quem fez.

## Recuperação de acesso

- **Pessoa de um setor esqueceu a senha:** a pessoa pede ao CCN. A Direção abre **Setores → ⋮ → Reenviar link · Nome** e entrega o link (WhatsApp, e-mail ou impresso). O link vale 24 horas e uma única vez. Com os e-mails automáticos ligados, o link também vai para o e-mail da pessoa.
- **Pessoa saiu do setor:** a Direção edita o setor e troca ou apaga o segundo responsável. O acesso antigo deixa de valer na hora, inclusive a sessão aberta e links pendentes.
- **Pessoa da Direção esqueceu a senha:** outra conta da Direção remove a conta dela e cria outra com senha inicial nova.
- **Nenhuma conta da Direção consegue entrar:** o operador autorizado da VM confirma a identidade por procedimento institucional e, com o ambiente privado carregado, redefine a senha direto no banco. Procedimento excepcional, fora do painel:

```bash
cd /opt/materiais-ccn/current
sudo -u materiais-ccn node -e "const {randomBytes,scryptSync}=require('node:crypto');const p=process.argv[1],s=randomBytes(16).toString('hex');console.log(s+':'+scryptSync(p,s,64).toString('hex'))" 'SENHA-NOVA-COM-10-OU-MAIS'
sudo -u postgres psql materiais_ccn -c "UPDATE masters SET password_hash='RESULTADO-ACIMA' WHERE username='admin';"
```

Apague o histórico do shell depois (`history -d`), porque a senha passou pela linha de comando.

## Dados e cópias

- Tudo fica no PostgreSQL: setores, listas, pedidos, PDFs dos pedidos, comunicados e movimentações.
- As **Movimentações** mostram 90 dias. As mais antigas saem da tela e vão para a tabela `developer_backups`, que nenhuma tela lê; só quem tem acesso ao banco consulta.
- `materiais-ccn-backup.timer` gera uma cópia diária em `/var/backups/materiais-ccn` e guarda 30 dias. **Leve uma cópia para fora da VM** e ensaie a restauração em outro banco:

```bash
sudo -u postgres createdb --owner=materiais_app materiais_restauracao_teste
sudo -u postgres pg_restore --no-owner --role=materiais_app -d materiais_restauracao_teste /var/backups/materiais-ccn/ARQUIVO.dump
```

Monitore espaço em disco, certificado, serviço, logs e atualizações de segurança do Debian e do Node.

## Atualização de código na VM

Registre o commit em uso e faça uma cópia do banco antes. Na VM:

```bash
cd /opt/materiais-ccn/current
git rev-parse --short HEAD
sudo systemctl start materiais-ccn-backup.service
git fetch origin
git checkout main
git pull --ff-only origin main
npm ci --omit=dev
npm run check
sudo systemctl start materiais-ccn-migrate.service
sudo systemctl restart materiais-ccn.service
sudo systemctl status materiais-ccn.service
```

Confira `/api/health`, o login da Direção, o login de um setor e um pedido. Se falhar, volte ao commit anterior (`git checkout COMMIT`), restaure a cópia correspondente e reinicie o serviço. Nunca coloque o arquivo de ambiente, cópias do banco ou senhas no repositório.
