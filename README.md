# Sistema de Solicitação de Materiais do CCN/UFPI

Este repositório entrega o **Sistema de Solicitação de Materiais** do Centro de Ciências da Natureza da UFPI para uma máquina virtual Debian. Pelo sistema, a Direção do CCN prepara as listas mensais de materiais (Expediente, Limpeza e Expediente Virtual), define prazos e confere os pedidos. Cada setor envia o próprio pedido com protocolo e PDF.

O código contém o esquema do banco, o servidor e os modelos de configuração. **Nenhuma credencial ou dado de produção está no Git.** A equipe responsável pela VM preenche os valores privados no servidor.

## Comece por aqui

1. [Instalação por SSH na VM Debian](deploy/debian/README.md)
2. [Operação, recuperação de acesso e atualização](deploy/OPERACAO.md)

| Caminho | Função |
|---|---|
| `public/admin/` | Painel da Direção (`/admin`) |
| `public/usuario/` | Área dos setores (`/usuario`) |
| `src/server.mjs` | Servidor HTTP (Node 22, sem framework), atrás do Nginx |
| `src/documents.mjs` | PDFs e planilhas Excel |
| `migrations/` | Tabelas e dados iniciais do PostgreSQL, aplicados em ordem |
| `scripts/verificar-ambiente.mjs` | Confere o ambiente privado antes de iniciar |
| `deploy/debian/` | Modelos de systemd, Nginx e ambiente |

## Como funciona, em resumo

- **Direção:** cada pessoa tem conta própria. Prepara e publica as listas, acompanha quem ainda não enviou, manda lembretes, confere, autoriza, encaminha ao Almoxarifado e registra a entrega (só o Material de Expediente é entregue pelo CCN).
- **Setores:** até duas pessoas por setor, cada uma com login e senha próprios. O sistema registra quem fez cada pedido.
- **Senhas:** a Direção gera um link de uso único para cada pessoa criar a própria senha. Quem esquecer pede um novo link ao CCN.
- **E-mails automáticos (opcional):** ligados pela Direção em Configurações, com a conta Gmail do CCN. Sem eles, tudo funciona pelo painel.

Publique aqui só versões aprovadas no ambiente de teste. Na VM, a equipe atualiza a branch `main` seguindo o [roteiro de operação](deploy/OPERACAO.md).
