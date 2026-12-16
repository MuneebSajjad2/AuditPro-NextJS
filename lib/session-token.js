import crypto from 'node:crypto';


export const generateSessionToken = () => {
  const token = crypto.randomBytes(32).toString('hex');
  return token;
}



export const hashSessionToken = (token) => {
  const hash = crypto.createHash('sha256').update(token).digest('hex');
  return hash;
}
