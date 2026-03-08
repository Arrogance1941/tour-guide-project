const DEV_API_URL = 'http://10.51.252.167:5000';
const PROD_API_URL = 'https://your-production-url.com'; // Replace when deploying

export const API_BASE_URL = __DEV__ ? DEV_API_URL : PROD_API_URL;
