package dev.vinxa.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;

import dev.vinxa.websocket.MeetingWebSocketHandler;
import dev.vinxa.websocket.CallSignalingHandler;

@Configuration
@EnableWebSocket
public class WebSocketConfig implements WebSocketConfigurer {

    private final MeetingWebSocketHandler meetingWebSocketHandler;
    private final CallSignalingHandler callSignalingHandler;

    public WebSocketConfig(MeetingWebSocketHandler meetingWebSocketHandler,
            CallSignalingHandler callSignalingHandler) {
        this.meetingWebSocketHandler = meetingWebSocketHandler;
        this.callSignalingHandler = callSignalingHandler;
    }

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry.addHandler(meetingWebSocketHandler, "/ws/meetings/**")
                .setAllowedOrigins("*");
        registry.addHandler(callSignalingHandler, "/ws/calls/**")
                .setAllowedOrigins("*");
    }
}
