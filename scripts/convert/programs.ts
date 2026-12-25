/** Where every area of ours gets uv, which brings Python and the packages of its tools. */
import type { SavedExtension } from '#backend/files/extension.ts';

const AT = 'https://files.pythonhosted.org/packages';
const file = 'uv-0.14.0.data/scripts/uv';

export const programs: SavedExtension['programs'] = {
  uv: {
    version: '0.14.0',
    'windows-x64': {
      get: `${AT}/bf/58/06a44d31faa6c149eb8ff52b5f8788a1a7ab49a99600d648c49c96d0f53d/uv-0.14.0-py3-none-win_amd64.whl`,
      sha256: 'bf2aa77b0798ddc74520593c4a89f37deca603761eec08a792587a934f42ecb3',
      file: `${file}.exe`,
    },
    'windows-arm64': {
      get: `${AT}/e6/65/a1ecdbc0a69e69aaa5774e78c91db1574936e6a0c28de130b3e23f28ca23/uv-0.14.0-py3-none-win_arm64.whl`,
      sha256: 'f16a8c333b11056609b5827f2ea7fe863fd73b6110cc8626bcb4ff1e848f34c5',
      file: `${file}.exe`,
    },
    'mac-x64': {
      get: `${AT}/cc/44/25800c67dc2bfc113b878c51d46efb9de2db785315106197530caa393fdf/uv-0.14.0-py3-none-macosx_10_12_x86_64.whl`,
      sha256: '278b26679b8213678e50c675d44fe374086ae4451c10503021fba1745af1317f',
      file,
    },
    'mac-arm64': {
      get: `${AT}/4f/b6/53273f03693939d28b735d44d37dadd578187efefab8f91e1b3fdfb5dbfe/uv-0.14.0-py3-none-macosx_11_0_arm64.whl`,
      sha256: 'facb765f1064d5831935155ff350e181a691aeb57671edac3df03e4fc19c43ee',
      file,
    },
    'linux-x64': {
      get: `${AT}/82/2e/71128f4d8235d7d82560f0c9ab305f26880a2122e4402f464dff7aae14f1/uv-0.14.0-py3-none-manylinux2014_x86_64.manylinux_2_17_x86_64.whl`,
      sha256: 'db600d1278ae358b79cad74f956e1e147a9d234303dbf67c2749bb9f0446bb66',
      file,
    },
    'linux-arm64': {
      get: `${AT}/c3/9c/539451da25a0501c0512317f41678d73a97601e29693ea0737a4b3967c24/uv-0.14.0-py3-none-manylinux2014_aarch64.manylinux_2_17_aarch64.musllinux_1_1_aarch64.whl`,
      sha256: '8e0f49f43a6b8dffa1101e53543e751f8ef2b89e2554b820dfd556bc4a4ae3c3',
      file,
    },
  },
};
