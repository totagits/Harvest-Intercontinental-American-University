import {createDemoServer} from './demoServer';

const demo = createDemoServer();
const http = demo.app.listen(Number(process.env.PORT) || 3000, '0.0.0.0',
  () => console.log('HIAU isolated demo ready'));
process.once('SIGTERM', () => http.close(() => demo.close()));
