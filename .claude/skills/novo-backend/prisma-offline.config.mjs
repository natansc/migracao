// Config usada SOMENTE para gerar SQL de migration sem conectar em banco nenhum.
// A URL é falsa de propósito: não troque pela real. O .env do projeto aponta
// para o mesmo banco do docker-compose de produção.
export default {
  datasource: { url: 'postgresql://offline:offline@127.0.0.1:1/offline' },
};
