const http = require("http");
const makeRequest = (url, method, headers = {}, body = null) => {
  return new Promise((resolve, reject) => {
    const options = { method, headers: { "Content-Type": "application/json", ...headers } };
    const req = http.request(url, options, (res) => {
      let data = ""; res.on("data", (chunk) => data += chunk);
      res.on("end", () => resolve({ statusCode: res.statusCode, body: data ? JSON.parse(data) : null }));
    });
    req.on("error", reject); if (body) req.write(JSON.stringify(body)); req.end();
  });
};
async function run() {
  const loginRes = await makeRequest("http://localhost:3000/api/auth/login", "POST", {}, { email: "super@sistema.com", password: "admin123" });
  const token = loginRes.body.token;
  const getRes = await makeRequest("http://localhost:3000/api/formularios?esPlantilla=true", "GET", { "x-auth-token": token });
  console.log("GET Result:", getRes);
}
run();
