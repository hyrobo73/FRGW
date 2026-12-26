import { resolve } from 'node:path';

export default {
  build: {
    rollupOptions: {
      input: {
        index: resolve('index.html'),
        yangyang: resolve('resto_YYG.html'),
        sokcho: resolve('resto_SKC.html'),
        gangneung: resolve('resto_GNG.html'),
      },
    },
  },
};
