// 无登录适配器：演示模式下所有请求归属同一个演示用户。
export function createNoneAdapter() {
  return {
    name: 'none',
    async verify() {
      return { id: 'demo-user', email: '', name: '演示用户' }
    },
  }
}
