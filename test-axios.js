const axios = require("axios");
async function run() {
  try {
    const loginRes = await axios.post("http://localhost:3000/api/auth/login", { email: "super@sistema.com", password: "admin123" });
    const token = loginRes.data.token;
    const res = await axios.get("http://localhost:3000/api/formularios", {
      params: { esPlantilla: true },
      headers: { "x-auth-token": token }
    });
    console.log("Axios got:", res.data);
  } catch (error) {
    console.error(error.response ? error.response.data : error.message);
  }
}
run();
