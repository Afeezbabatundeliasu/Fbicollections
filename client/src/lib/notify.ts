import { toast } from 'react-toastify'

/** Design rule: success/info toasts auto-dismiss after 5s; errors stay until closed. */
export const notify = {
  success: (message: string) => toast.success(message),
  info: (message: string) => toast.info(message),
  error: (message: string) => toast.error(message, { autoClose: false }),
}
