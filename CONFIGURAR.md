# 🎂 Minhas Entregas Confeitaria — Guia de Configuração

## Como publicar e usar o app

---

## 1. Gerar os ícones do app

1. Abra o arquivo `gerar-icones.html` no navegador (duplo clique)
2. Dois arquivos serão baixados automaticamente: `icon-192.png` e `icon-512.png`
3. Mova os dois arquivos para a pasta `icons/` do projeto

---

## 2. Configurar o banco de dados Firebase (para acesso online compartilhado)

> Sem isso, o app funciona apenas em modo local (dados ficam só no celular/computador).

### Passo a passo:

1. Acesse https://console.firebase.google.com
2. Clique em **"Criar um projeto"**
3. Dê um nome (ex: `minha-confeitaria`) e clique em Continuar
4. Desative o Google Analytics (opcional) e clique em **Criar projeto**
5. Na tela do projeto, clique no ícone **`</>`** (Web) para adicionar um app web
6. Dê um apelido (ex: `entregas-app`) e clique em **Registrar app**
7. Copie o objeto `firebaseConfig` que aparece na tela

### Configurar o Firestore:

1. No menu lateral, clique em **Build → Firestore Database**
2. Clique em **Criar banco de dados**
3. Selecione **Iniciar no modo de teste** (ou produção depois)
4. Escolha a região mais próxima (ex: `us-east1` ou `southamerica-east1`)
5. Clique em **Ativar**

### Configurar as regras de segurança:

1. No Firestore, clique na aba **Regras**
2. Substitua o conteúdo por:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /entregas/{id} {
      allow read, write: if true;
    }
  }
}
```

3. Clique em **Publicar**

### Inserir as credenciais no app:

1. Abra o arquivo `index.html` em um editor de texto
2. Encontre o bloco `window.FIREBASE_CONFIG`
3. Substitua os valores `YOUR_...` pelas credenciais copiadas do Firebase:

```javascript
window.FIREBASE_CONFIG = {
  apiKey:            "AIzaSy...",           // sua chave
  authDomain:        "seu-projeto.firebaseapp.com",
  projectId:         "seu-projeto",
  storageBucket:     "seu-projeto.appspot.com",
  messagingSenderId: "123456789",
  appId:             "1:123...:web:abc..."
};
```

---

## 3. Publicar o app (para acessar pelo link)

### Opção A: Netlify (mais fácil, gratuito)

1. Acesse https://netlify.com e crie uma conta gratuita
2. Arraste a pasta `app entregas` inteira para a área de upload em **Sites → Add new site → Deploy manually**
3. Em segundos você recebe um link como `https://nome-aleatorio.netlify.app`
4. Compartilhe esse link com o entregador!

### Opção B: Firebase Hosting (integrado ao Firebase)

```bash
npm install -g firebase-tools
firebase login
firebase init hosting
firebase deploy
```

### Opção C: GitHub Pages (gratuito)

1. Crie um repositório no GitHub
2. Faça upload dos arquivos
3. Vá em Settings → Pages → Branch: main
4. Acesse pelo link `https://seu-usuario.github.io/nome-do-repo`

---

## 4. Usar como PWA (instalar no celular)

Após acessar o link pelo celular:

- **Android (Chrome)**: Toque nos 3 pontos → "Adicionar à tela inicial"
- **iPhone (Safari)**: Toque no ícone de compartilhar → "Adicionar à Tela de Início"

---

## Dúvidas e suporte ##

O app funciona no modo local (localStorage) mesmo sem Firebase. Perfeito para testar antes de configurar o banco de dados online.

**Ícones necessários na pasta `icons/`:**
- `icon-192.png` (192×192 pixels)
- `icon-512.png` (512×512 pixels)
