// Configuração do casal. Troque nomes e PINs aqui.
// mode: 'std' = progressão dupla (reps até o topo, depois carga); 'base' = iniciante (reps → séries → carga).
// Sem Supabase, o login é pelo PIN e os dados ficam no aparelho (dois perfis podem dividir o mesmo celular).
// Com Supabase (url + anonKey + o e-mail de cada um), o login vira e-mail e senha e os dois sincronizam em tempo real.
// O PIN só separa perfis: quem abre o código vê os PINs. Login de verdade é o do Supabase.
window.TREINO_CONFIG = {
  users: [
    { id: 'ele', nome: 'Ele', pin: '1234', email: '', mode: 'std' },
    { id: 'ela', nome: 'Ela', pin: '4321', email: '', mode: 'base' }
  ],
  supabase: { url: '', anonKey: '' },
  chatEndpoint: '/api/chat'
};
