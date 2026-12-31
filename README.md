# bounce

Open public/index.html directly or serve the public folder on any static host.
For local testing run `python3 -m http.server 8080 --bind 127.0.0.1 --directory public`.

Visit http://127.0.0.1:8080/?image=https://example.com/logo.png with your own direct image link.
Without an image, the page shows instructions and a form that encodes the link for you.
Use HTTPS and a host that allows embedding. If a link fails or takes longer than 15 seconds to load, the form reopens and flags that link.

Choose a background color in the form or append `&bg=182040` to the image link.
Use a three- or six-digit hex color without the # or a CSS color name like `navy`.
The default is black.

Set the image width in pixels with `&size=300`. The image keeps its proportions
and fits within 90% of the screen in each direction. Omit size for automatic sizing.

Use `&speed=2` for twice the normal speed or `&speed=0.5` for half speed.
The minimum is 0.01 and the default is 1. The image box touches the viewport edges when it bounces.
Transparent padding in the image can still leave a visible gap.

Try the local logo on blue at
http://127.0.0.1:8080/?image=http://127.0.0.1:8080/bounce.svg&bg=182040&size=300

For links with their own query parameters, encode the whole link using
`"?image=" + encodeURIComponent(imageUrl)` to preserve characters like & and +.

## Multiple images

Use **+ Add image** to give each image its own URL, width, and speed.
Each `image` starts a group. Put its optional `size` and `speed` before the next
`image`. Keep the parameters in order. The background applies to all groups.
Images pass through each other. If any link fails, the form flags it for editing.

Try two copies of the local logo with different widths and speeds:

http://127.0.0.1:8080/?image=http://127.0.0.1:8080/bounce.svg&size=200&speed=1&image=http://127.0.0.1:8080/bounce.svg&size=100&speed=2&bg=182040
