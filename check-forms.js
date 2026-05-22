const db = require("./db/knex");
async function run() {
  const forms = await db("formularios").select("id", "titulo", "es_plantilla", "empresa_id");
  console.log(forms);
  process.exit(0);
}
run();
