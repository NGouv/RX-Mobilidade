# Configuração do painel RX

O site público continua sem dependências de cliente do Supabase. Leituras públicas usam as políticas RLS; operações administrativas passam por `api/admin.js`, que valida o usuário autenticado e sua função `admin` antes de usar a chave de serviço.

## Preparar o Supabase

1. Crie um projeto Supabase e execute `migrations/001_admin_schema.sql` pelo SQL Editor.
2. Crie ou convide a conta administrativa em **Authentication → Users** e confirme o e-mail.
3. Abra `supabase/grant-admin-role.sql`, substitua o e-mail de exemplo pelo e-mail exato dessa conta e execute o script no SQL Editor do mesmo projeto Supabase. O script atualiza somente `auth.users.raw_app_meta_data`, preserva as outras chaves e aborta se não encontrar exatamente uma conta.
4. Saia do painel e entre novamente. A permissão é emitida em `app_metadata.role`; sessões/token anteriores não recebem a alteração retroativamente.

5. Configure estas variáveis no projeto Vercel (Production, Preview e Development quando aplicável):

   - `SUPABASE_URL`: URL do projeto.
   - `SUPABASE_ANON_KEY`: chave anon/publicável do projeto.
   - `SUPABASE_SERVICE_ROLE_KEY`: chave secreta de serviço (service-role JWT ou Secret API key, conforme o projeto). **Nunca** use prefixo `NEXT_PUBLIC_` nem a inclua no HTML, JavaScript ou repositório.

   A chave de serviço deve existir somente no ambiente server-side da Vercel e no terminal seguro usado para a importação inicial.

6. Antes de substituir a fonte local no deploy, importe os dados que já estão em `legacy-seed.json`:

   ```powershell
   $env:SUPABASE_URL = Read-Host "URL do projeto Supabase"
   $secret = Read-Host "Chave service-role" -AsSecureString
   $secretPtr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
   try {
     $env:SUPABASE_SERVICE_ROLE_KEY = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($secretPtr)
     node scripts/import-legacy-data.mjs
   } finally {
     [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($secretPtr)
     Remove-Item Env:SUPABASE_SERVICE_ROLE_KEY -ErrorAction SilentlyContinue
     Remove-Variable secret
   }
   ```

   O importador é idempotente por slug e `source_key`: não atualiza nem exclui registros já existentes e importa apenas os dados ausentes. Ele preserva os dois produtos e as 32 avaliações atuais. Os caminhos `assets/...` permanecem válidos; imagens novas usam o bucket público `product-images`.

7. Publique/deploy o site na Vercel. O painel fica em `/admin`. A autenticação requer e-mail confirmado e `app_metadata.role = "admin"`. A sessão do painel é um cookie `HttpOnly`, `SameSite=Strict`; não há credenciais ou banco de dados administrativo em `localStorage`.

## Dados e segurança

- Produtos, imagens, avaliações e configurações são armazenados no Supabase. `legacy-seed.json` é somente uma fotografia de migração, não é carregada pelo site em runtime.
- Produtos e avaliações inativos são omitidos nas leituras públicas. A API administrativa continua listando registros inativos para que possam ser reativados.
- As políticas RLS permitem leitura pública somente de conteúdo ativo/publicado e escrita autenticada apenas com o claim `app_metadata.role = "admin"`. A API aplica ainda sua própria verificação antes de cada operação.
- O papel administrativo deve ser atribuído somente pelo operador no SQL Editor, usando `supabase/grant-admin-role.sql`. Não use `user_metadata`: o próprio usuário pode alterar esses metadados, e eles não concedem acesso administrativo.
- O bucket de imagens é público apenas para leitura do catálogo. Uploads e exclusões são autorizados por URLs de upload assinadas emitidas pela API após validar a sessão administrativa.
- A chave de serviço ignora RLS e, por isso, fica isolada no backend. Nunca a envie ao navegador.
