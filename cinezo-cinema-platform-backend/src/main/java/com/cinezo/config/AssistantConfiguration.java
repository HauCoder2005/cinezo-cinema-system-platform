package com.cinezo.config;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

import com.cinezo.config.properties.AssistantProperties;

@Configuration
@EnableConfigurationProperties
public class AssistantConfiguration {
    @Bean
    public AssistantProperties assistantProperties(Environment environment) {
        AssistantProperties properties = new AssistantProperties();
        // Read the documented environment spelling without a token default or YAML value.
        properties.setInternalToken(environment.getProperty("CINEZO_ASSISTANT_INTERNAL_TOKEN"));
        properties.setBaseUrl(environment.getProperty("CINEZO_ASSISTANT_BASE_URL", properties.getBaseUrl()));
        String readTimeout = environment.getProperty("CINEZO_ASSISTANT_READ_TIMEOUT");
        if (readTimeout != null) {
            properties.setReadTimeout(org.springframework.boot.convert.DurationStyle.detectAndParse(readTimeout));
        }
        return properties;
    }

    @Bean
    public RestClient assistantRestClient(AssistantProperties properties) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(properties.getConnectTimeout());
        factory.setReadTimeout(properties.getReadTimeout());
        return RestClient.builder().baseUrl(properties.getBaseUrl()).requestFactory(factory).build();
    }
}
