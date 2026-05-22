const Formulario = require('../models-pg/Formulario');

async function main() {
  try {
    const form = await Formulario.findById(78);
    if (!form) {
      console.log('Formulario 78 no encontrado.');
      process.exit(1);
    }
    console.log('--- FORMULARIO 78 ---');
    console.log('ID:', form.id);
    console.log('Título:', form.titulo);
    console.log('Campos:');
    console.log(JSON.stringify(form.campos, null, 2));
    process.exit(0);
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

main();
