// hashPassword.js
import bcrypt from 'bcryptjs';

const plain = process.argv[2] || 'Admin123'; // puedes pasar la contraseña por argumento
const saltRounds = 10;

(async () => {
  try {
    const hash = await bcrypt.hash(plain, saltRounds);
    console.log('PLAIN:', plain);
    console.log('HASH:', hash);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
})();