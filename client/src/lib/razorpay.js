let loader;

/** Loads Razorpay Checkout script once. */
export function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve(true);
  loader ||= new Promise((resolve) => {
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => resolve(true);
    s.onerror = () => {
      loader = null;
      resolve(false);
    };
    document.body.appendChild(s);
  });
  return loader;
}
