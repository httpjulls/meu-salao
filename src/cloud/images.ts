/** Reduz e comprime uma foto antes de enviar (economiza internet e espaço). */
export async function compressImage(file: File, maxSide: number): Promise<Blob> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.decoding = 'async'
    img.src = url
    await img.decode()
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight))
    const w = Math.round(img.naturalWidth * scale)
    const h = Math.round(img.naturalHeight * scale)
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    canvas.getContext('2d')!.drawImage(img, 0, 0, w, h)
    const toBlob = (type: string) => new Promise<Blob | null>((ok) => canvas.toBlob(ok, type, 0.82))
    // Safari antigo não gera webp: cai para jpeg
    const webp = await toBlob('image/webp')
    if (webp && webp.type === 'image/webp') return webp
    const jpg = await toBlob('image/jpeg')
    if (!jpg) throw new Error('Não deu para ler essa foto.')
    return jpg
  } catch {
    throw new Error('Não deu para ler essa foto. Tente outra.')
  } finally {
    URL.revokeObjectURL(url)
  }
}
