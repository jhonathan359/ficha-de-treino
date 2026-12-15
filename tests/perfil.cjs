// O app agora pede login (js/login.js). Os testes entram direto como "ele" (dono dos dados de ficha.v1),
// a não ser que o teste já tenha escolhido outro perfil.
module.exports=alvo=>alvo.addInitScript(()=>{try{if(!localStorage.getItem('ficha.perfil'))localStorage.setItem('ficha.perfil','"ele"')}catch(e){}});
