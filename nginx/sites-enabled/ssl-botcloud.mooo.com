server {
    listen 80;
    listen [::]:80;
    server_name botcloud.mooo.com;
    location ^~ /.well-known/acme-challenge/ {
        root /var/lib/letsencrypt/botcloud;
        default_type text/plain;
        try_files $uri =404;
    }
    location / { return 301 https://botcloud.mooo.com$request_uri; }
}

server {
    listen 443 ssl;
    listen [::]:443 ssl;
    server_name botcloud.mooo.com;
    ssl_certificate /etc/letsencrypt/live/botcloud.mooo.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/botcloud.mooo.com/privkey.pem;
    include /etc/letsencrypt/options-ssl-nginx.conf;
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;
    root /var/www/botcloud;
    index index.html;
    include /etc/nginx/snippets/botcloud-pres.conf;
    location = / { return 302 /html/index.html$is_args$args; }
    location ~ ^/(index|login|register|dashboard)\.html$ { return 302 /html/$1.html$is_args$args; }
    location ~ ^/(style|bot-tools)\.css$ { return 302 /css/$1.css$is_args$args; }
    location / { try_files $uri $uri/ =404; }
    location ~ /\. { deny all; }
}
