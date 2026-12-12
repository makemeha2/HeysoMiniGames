// 테스트 전용: 'virtual:pwa-register/react'는 vite-plugin-pwa가 빌드 때 만들어 주는 가상 모듈이다.
export function useRegisterSW() {
  return {
    needRefresh: [false, () => {}] as const,
    offlineReady: [false, () => {}] as const,
    updateServiceWorker: async () => {},
  }
}
