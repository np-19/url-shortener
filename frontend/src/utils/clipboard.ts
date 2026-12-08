import { toast } from 'sonner';

export async function copyTextWithToast(text: string, label = 'Link copied to clipboard'): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    toast.success(label);
    return true;
  } catch {
    toast.error('Unable to copy to clipboard');
    return false;
  }
}
