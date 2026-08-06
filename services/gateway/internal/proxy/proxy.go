package proxy

import (
	"net/http"
	"net/http/httputil"
	"net/url"
	"strings"
)

func NewReverseProxy(target string) (*httputil.ReverseProxy, error) {
	u, err := url.Parse(target)
	if err != nil {
		return nil, err
	}
	rp := httputil.NewSingleHostReverseProxy(u)

	// Strip CORS headers set by upstream services — the gateway's own
	// corsMiddleware is the single authority for CORS.  Without this,
	// browsers see duplicate Access-Control-* headers and reject the
	// response as a CORS error even though the status is 200.
	rp.ModifyResponse = func(resp *http.Response) error {
		for key := range resp.Header {
			if strings.HasPrefix(strings.ToLower(key), "access-control-") {
				resp.Header.Del(key)
			}
		}
		return nil
	}

	return rp, nil
}

func Handler(target string) http.Handler {
	p, err := NewReverseProxy(target)
	if err != nil {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			http.Error(w, "bad gateway", http.StatusBadGateway)
		})
	}
	return p
}
